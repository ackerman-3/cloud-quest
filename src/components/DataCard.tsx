// 기록 탭 맨 아래 "데이터": 백업하기, 불러오기, iCloud 백업(아이폰 앱에서만), 기록 초기화
import { useEffect, useRef, useState } from 'react'
import { GOLD } from '../data/rewards'
import { inExpoApp, IS_APP, shareBackupInApp } from '../env'
import { allowLessBackup, hasICloud, icloudAuto, icloudError, icloudHeld, icloudInfo, icloudLoad, icloudSave, setICloudAuto } from '../icloud'
import { exportJson, goldBalance, ownedTitles, readBackup, today, type Progress } from '../store'
import { ConfirmDialog } from './ConfirmDialog'
import { Icon } from './Kit'
import { Sheet } from './Sheet'
import '../records.css'

type Open = 'save' | 'load' | 'paste' | 'icloud' | 'reset'
type Msg = { text: string; bad?: boolean }
const fmtAt = (t: number) => new Date(t).toLocaleString('ko-KR', { month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit' })
const stamp = (p: Progress): Progress => ({ ...p, lastBackup: Date.now() })
const fmtDay = (t: number) => today(new Date(t)).slice(5).replace('-', '.')

function Row({ title, sub, danger, onClick }: { title: string; sub?: string; danger?: boolean; onClick: () => void }) {
  return (
    <button type="button" className={`g-row ${danger ? 'dt-danger' : ''}`} onClick={onClick}>
      <span className="g-row-text">
        <b>{title}</b>
        {sub && <small>{sub}</small>}
      </span>
      <Icon name="right" size={18} className="g-chev" />
    </button>
  )
}

export function DataCard({ progress, setProgress, onRestore, onReset }: { progress: Progress; setProgress: (p: Progress) => void; onRestore: (p: Progress) => void; onReset: () => void }) {
  const [open, setOpen] = useState<Open | null>(null)
  const [msg, setMsg] = useState<Msg | null>(null)
  const [now] = useState(Date.now) // 이 화면을 연 때
  const [pasted, setPasted] = useState('')
  // 확인 창: 불러올 기록은 물어본 때의 것을 담아 둔다
  const [ask, setAsk] = useState<{ kind: 'restore'; p: Progress; odd: number } | { kind: 'save' | 'auto' | 'reset' } | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)
  // 공유 창이나 iCloud를 기다리는 사이 바뀐 기록(출석 등)을 덮지 않게 늘 지금 기록을 쓴다
  const latest = useRef(progress)
  useEffect(() => {
    latest.current = progress
  }, [progress])
  // iCloud 백업(아이폰 앱에서만): 'off' = iCloud를 쓸 수 없음, at = iCloud에 있는 백업 시각(null이면 없음)
  const icloudOn = hasICloud()
  const [ic, setIc] = useState<{ at: number | null } | 'loading' | 'off'>('loading')
  const [icBusy, setIcBusy] = useState(false)
  const [icAuto, setIcAuto] = useState(icloudAuto)
  useEffect(() => {
    if (open !== 'icloud') return
    let live = true
    void icloudInfo().then((r) => live && setIc(r.ok ? { at: r.at ?? null } : 'off'))
    return () => {
      live = false
    }
  }, [open])
  const icWait = icBusy || ic === 'off' || ic === 'loading'
  const icAt = typeof ic === 'object' ? ic.at : null
  const autoOn = icloudOn && icAuto

  const show = (o: Open) => {
    setMsg(null)
    setPasted('')
    setOpen(o)
  }
  const good = (text: string) => setMsg({ text })
  const bad = (text: string) => setMsg({ text, bad: true })
  const backedUp = () => setProgress(stamp(latest.current))

  const download = async (close: () => void) => {
    const name = `stacktory-backup-${today()}.json`
    const text = exportJson(progress)
    if (inExpoApp()) {
      if (!(await shareBackupInApp(name, text))) return bad('파일로 내보내지 못했어요. "내용 복사"를 이용해 주세요.')
      good('백업 공유 창을 열었어요. "파일에 저장"을 고르면 보관돼요.')
    } else if (IS_APP) {
      // 아이폰 앱 안에서는 내려받기가 없어 공유 창으로 저장한다
      try {
        await navigator.share({ files: [new File([text], name, { type: 'application/json' })] })
      } catch (e) {
        if ((e as Error).name !== 'AbortError') bad('파일로 내보내지 못했어요. "내용 복사"를 이용해 주세요.')
        return
      }
      good('백업 파일을 내보냈어요.')
    } else {
      const a = document.createElement('a')
      a.href = URL.createObjectURL(new Blob([text], { type: 'application/json' }))
      a.download = name
      a.click()
      setTimeout(() => URL.revokeObjectURL(a.href), 2000)
      good('백업 파일을 저장했어요. 다운로드 폴더에 있어요.')
    }
    backedUp()
    close()
  }
  const copy = async (close: () => void) => {
    try {
      await navigator.clipboard.writeText(exportJson(progress))
    } catch {
      return bad('복사하지 못했어요. "파일로 저장"을 이용해 주세요.')
    }
    backedUp()
    good('백업 내용을 복사했어요. 메모 앱 등에 붙여 넣어 보관하세요.')
    close()
  }
  const restore = (text: string) => {
    const r = readBackup(text)
    if ('why' in r) return bad(`${r.why} 지금 기록은 그대로예요.`)
    setMsg(null)
    setAsk({ kind: 'restore', ...r })
  }

  const icSave = async () => {
    setIcBusy(true)
    const r = await icloudSave(exportJson(progress))
    setIcBusy(false)
    if (!r.ok) {
      bad(icloudError(r))
      return false
    }
    setIc({ at: r.at ?? Date.now() })
    backedUp()
    good('iCloud에 백업했어요.')
    return true
  }
  const icLoad = async () => {
    setIcBusy(true)
    const r = await icloudLoad()
    setIcBusy(false)
    if (!r.ok) return bad(icloudError(r))
    if (!r.text) return bad('아직 iCloud에 백업이 없어요.')
    restore(r.text)
  }
  const toggleAuto = async (on: boolean) => {
    if (on && !(await icSave())) return
    setICloudAuto(on)
    setIcAuto(on)
    good(on ? '자동 백업을 켰어요.' : '자동 백업을 껐어요.')
  }

  const days = progress.lastBackup ? Math.max(0, Math.floor((now - progress.lastBackup) / 86400000)) : null
  const late = !autoOn && (days === null || days >= 7)
  const when = autoOn ? 'iCloud 자동 백업 켜짐' : progress.lastBackup ? `마지막 백업 ${fmtDay(progress.lastBackup)}${days ? ` · ${days}일 전` : ''}` : '아직 백업 안 함'
  const note = msg && (
    <p className={msg.bad ? 'bad-note' : 'ok-note'} role={msg.bad ? 'alert' : 'status'}>
      {msg.text}
    </p>
  )

  return (
    <>
      <section className="card data-card">
        <div className="card-head">
          <h2>데이터</h2>
          <small className={late ? 'g-tag dt-late' : 'muted'}>{when}</small>
        </div>
        {!autoOn && <p className="dt-about">기록은 이 기기에만 저장돼요. 기기를 바꾸거나 앱을 지우기 전에 백업해 주세요.</p>}
        <div className="dt-rows">
          <Row title="백업하기" onClick={() => show('save')} />
          <Row title="불러오기" onClick={() => show('load')} />
          {icloudOn && <Row title="iCloud 백업" onClick={() => show('icloud')} />}
          <Row title="기록 초기화" danger onClick={() => show('reset')} />
        </div>
        {!open && note}
      </section>

      <input
        ref={fileRef}
        type="file"
        accept="application/json,.json"
        hidden
        onChange={async (e) => {
          const f = e.target.files?.[0]
          e.target.value = ''
          if (!f) return
          try {
            restore(await f.text())
          } catch {
            bad('파일을 읽지 못했어요. 지금 기록은 그대로예요.')
          }
        }}
      />

      {open === 'save' && (
        <Sheet title="백업하기" onClose={() => setOpen(null)}>
          {(close) => (
            <>
              <div className="dt-rows">
                <Row title="파일로 저장" sub="다른 기기에서도 불러올 수 있어요" onClick={() => void download(close)} />
                <Row title="내용 복사" onClick={() => void copy(close)} />
              </div>
              <p className="dt-about">보낸 문의는 백업에 들어가지 않아요.</p>
              {note}
            </>
          )}
        </Sheet>
      )}
      {(open === 'load' || open === 'paste') && (
        <Sheet title="불러오기" onClose={() => setOpen(null)}>
          {open === 'load' ? (
            <div className="dt-rows">
              <Row title="파일에서" sub="stacktory-backup으로 시작하는 백업 파일" onClick={() => fileRef.current?.click()} />
              <Row title="붙여 넣기" sub="복사해 둔 백업 내용" onClick={() => show('paste')} />
            </div>
          ) : (
            <form
              className="dt-paste"
              onSubmit={(e) => {
                e.preventDefault()
                restore(pasted)
              }}
            >
              <label htmlFor="dt-paste">복사해 둔 백업 내용을 붙여 넣으세요</label>
              <textarea
                id="dt-paste"
                className="g-input"
                rows={6}
                autoFocus
                autoCapitalize="off"
                autoCorrect="off"
                spellCheck={false}
                value={pasted}
                aria-invalid={!!msg?.bad}
                onChange={(e) => {
                  setPasted(e.target.value)
                  setMsg(null)
                }}
              />
              {note}
              <div className="g-btns">
                <button type="button" className="ghost" onClick={() => show('load')}>
                  뒤로
                </button>
                <button className="primary" disabled={!pasted.trim()}>
                  불러오기
                </button>
              </div>
            </form>
          )}
          {open === 'load' && note}
        </Sheet>
      )}
      {open === 'icloud' && (
        <Sheet title="iCloud 백업" onClose={() => setOpen(null)}>
          <p className="dt-about">
            {ic === 'loading'
              ? 'iCloud를 확인하고 있어요…'
              : ic === 'off'
                ? 'iCloud를 쓸 수 없어요. 아이폰 설정 → 내 이름 → iCloud에서 iCloud Drive를 켜 주세요.'
                : ic.at
                  ? `마지막 iCloud 백업: ${fmtAt(ic.at)}`
                  : '아직 iCloud에 백업하지 않았어요.'}
          </p>
          <div className="g-btns">
            <button className="ghost" disabled={icWait || !icAt} onClick={() => void icLoad()}>
              iCloud에서 불러오기
            </button>
            <button className="primary" disabled={icWait} onClick={() => (icAt ? setAsk({ kind: 'save' }) : void icSave())}>
              iCloud에 백업
            </button>
          </div>
          <label className="dt-auto">
            <input type="checkbox" checked={icAuto} disabled={icWait} onChange={(e) => (e.target.checked && icAt ? setAsk({ kind: 'auto' }) : void toggleAuto(e.target.checked))} />
            기록이 바뀌면 iCloud에 자동으로 백업
          </label>
          {autoOn && icloudHeld() && <p className="bad-note">지금 기록이 iCloud 백업보다 적어서 자동 백업을 멈췄어요. 예전 기록이 필요하면 iCloud에서 불러오고, 지금 기록으로 바꾸려면 iCloud에 백업을 눌러 주세요.</p>}
          <p className="dt-about">앱을 다시 깔거나 기기를 바꿔도 같은 Apple ID면 불러올 수 있어요.</p>
          {note}
        </Sheet>
      )}
      {open === 'reset' && (
        <Sheet title="기록 초기화" onClose={() => setOpen(null)}>
          {(close) => (
            <>
              <p className="dt-lead">아래 기록이 모두 지워지고 되돌릴 수 없어요.</p>
              <ul className="dt-list">
                <li>완료 기록 {progress.completions.length}건, 다시 하기 기록, 별, 학습 달력, 승급</li>
                <li>
                  칭호 {ownedTitles(progress).size}개, 골드 {goldBalance(progress).toLocaleString('ko-KR')}
                  {GOLD}, 출석
                </li>
                <li>사무실의 가구와 배치, 기념품</li>
                <li>동료 꾸미기, 팀워크, 대화와 선물 기록</li>
                <li>진행 중인 프로젝트</li>
              </ul>
              <p className="dt-about">하루 목표, 처음 쓴 날, 보낸 문의는 그대로예요.</p>
              {autoOn && <p className="bad-note">iCloud 자동 백업이 켜져 있어서 iCloud 백업도 잠시 뒤 빈 기록으로 바뀌어요. 남겨 두려면 먼저 자동 백업을 꺼 주세요.</p>}
              <div className="g-btns">
                <button className="danger" onClick={() => setAsk({ kind: 'reset' })}>
                  초기화
                </button>
                <button className="primary" onClick={close}>
                  취소
                </button>
              </div>
            </>
          )}
        </Sheet>
      )}

      {ask?.kind === 'restore' && (
        <ConfirmDialog
          title={`완료 기록 ${ask.p.completions.length}건으로 덮어쓸까요?`}
          stay="취소"
          leave="덮어쓰기"
          onStay={() => setAsk(null)}
          onLeave={() => {
            setAsk(null)
            setOpen(null)
            allowLessBackup()
            onRestore(ask.p)
            good('기록을 불러왔어요.')
          }}
        >
          지금 기록은 사라져요.
          {ask.odd > 0 && (
            <>
              <br />
              이상한 기록 {ask.odd}개는 빼거나 고쳤어요.
            </>
          )}
        </ConfirmDialog>
      )}
      {ask?.kind === 'save' && (
        <ConfirmDialog
          title="iCloud 백업을 지금 기록으로 바꿀까요?"
          stay="취소"
          leave="바꾸기"
          onStay={() => setAsk(null)}
          onLeave={() => {
            setAsk(null)
            void icSave()
          }}
        >
          {icAt && `${fmtAt(icAt)} 백업 → 지금 완료 ${progress.completions.length}건`}
        </ConfirmDialog>
      )}
      {ask?.kind === 'auto' && (
        <ConfirmDialog
          title="자동 백업을 켤까요?"
          stay="취소"
          leave="켜기"
          onStay={() => setAsk(null)}
          onLeave={() => {
            setAsk(null)
            void toggleAuto(true)
          }}
        >
          다른 기기의 기록이 있다면 먼저 불러오세요.
        </ConfirmDialog>
      )}
      {ask?.kind === 'reset' && (
        <ConfirmDialog
          title="모든 기록을 지울까요?"
          stay="취소"
          leave="초기화"
          onStay={() => setAsk(null)}
          onLeave={() => {
            setAsk(null)
            setOpen(null)
            onReset()
            good('기록을 초기화했어요.')
          }}
        >
          되돌릴 수 없어요.
        </ConfirmDialog>
      )}
    </>
  )
}
