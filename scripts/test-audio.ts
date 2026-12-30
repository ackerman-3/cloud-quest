import assert from 'node:assert/strict'
import { audioSettings, playEffect, selectTrack, setSound, speaker, startVoice, stopVoice } from '../src/audio'

const sent: unknown[] = []
const app = { audio: { isBGMEnabled: true, isVoiceEnabled: true, isUISFXEnabled: true, isSimSFXEnabled: true } }
Object.assign(globalThis, { ReactNativeWebView: { postMessage: (s: string) => sent.push(JSON.parse(s)) } })
selectTrack(true)
assert.equal(audioSettings(), undefined)
assert.equal(sent.length, 0)
Object.assign(globalThis, { CQ_APP: app })
assert.deepEqual(['lead', 'senior', 'peer', 'me', 'flower', ''].map(speaker),
  ['teamlead', 'colleague', 'colleague', 'junior', undefined, undefined])
const tick = startVoice('lead')
tick('안 \n…!?')
assert.equal(sent.length, 0)
tick('녕')
tick('하세')
assert.equal(sent.length, 1)
tick('요. A1')
stopVoice()
assert.deepEqual(sent.splice(0), [...Array(3).fill({ type: 'audio', voice: 'teamlead' }), { type: 'audio', voice: 'stop' }])
setSound('isVoiceEnabled', false)
setSound('isVoiceEnabled', false)
playEffect('correct')
setSound('isSimSFXEnabled', false)
playEffect('sim-start')
playEffect('wrong')
tick('가나다라')
startVoice('me')('테스트')
selectTrack(true)
assert.deepEqual(sent.splice(0), [
  { type: 'audio', channel: 'isVoiceEnabled', enabled: false },
  { type: 'audio', effect: 'correct' },
  { type: 'audio', channel: 'isSimSFXEnabled', enabled: false },
  { type: 'audio', track: 'project' },
])
setSound('isBGMEnabled', false)
setSound('isVoiceEnabled', true)
setSound('isVoiceEnabled', true)
setSound('isUISFXEnabled', false)
assert.deepEqual(audioSettings(), { isBGMEnabled: false, isVoiceEnabled: true, isUISFXEnabled: false, isSimSFXEnabled: false })
startVoice('flower')('안녕하세요')
startVoice('me')('안녕')
playEffect('complete')
setSound('isSimSFXEnabled', true)
playEffect('complete')
assert.deepEqual(sent.slice(3), [{ type: 'audio', voice: 'junior' }, { type: 'audio', channel: 'isSimSFXEnabled', enabled: true }, { type: 'audio', effect: 'complete' }])
console.log('OK 화면과 화자, 문장부호 제외 2·3글자 간격, 독립 설정, 구버전 호환')
