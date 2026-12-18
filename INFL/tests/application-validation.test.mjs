import test from 'node:test';
import assert from 'node:assert/strict';
import {applicationInput,validVisit,localVisitInput,mayCancel,isOccupied,activityGroup} from '../src/lib/application-validation.ts';
const now=Date.parse('2026-12-18T00:00:00Z');
const window={visitStartsAt:'2026-12-20T00:00:00Z',visitEndsAt:'2026-12-25T00:00:00Z'};
function form(){
  const f=new FormData();
  for(const [k,v] of Object.entries({nickname:'테스트',motivation:'지원동기입니다. '.repeat(8),content_plan:'콘텐츠 계획입니다. '.repeat(8),companions:'1',visit1:'2026-12-20T09:00',visit2:'2026-12-21T13:00',visit3:'2026-12-22T18:00',consent:'on'}))f.set(k,v);
  return f;
}
test('지원서 정상 입력 및 세 개의 순위',()=>{const x=applicationInput(form(),window,now);assert.equal(x?.visits.length,3);assert.equal(x?.visits[0],'2026-12-20T00:00:00.000Z');assert.equal(x?.companions,1);});
test('1순위만으로 신청 가능',()=>{const f=form();f.delete('visit2');f.delete('visit3');assert.equal(applicationInput(f,window,now)?.visits.length,1);});
for(const [key,value] of [['nickname',''],['motivation','짧음'],['motivation','가'.repeat(301)],['content_plan','짧음'],['content_plan','가'.repeat(501)],['companions','-1'],['companions','4'],['companions','1.5'],['visit1',''],['visit2','2026-12-20T09:00'],['visit3','2026-12-26T09:00'],['visit1','2026-12-19T09:00'],['consent','off']])
  test('잘못된 '+key+' 거부',()=>{const f=form();f.set(key,value);assert.equal(applicationInput(f,window,now),null);});
test('유효한 서울 시간과 경계',()=>{assert.equal(validVisit('2026-12-25T09:00',window,now),'2026-12-25T00:00:00.000Z');assert.equal(validVisit('2026-12-25T09:01',window,now),null);assert.equal(validVisit('2026-12-18T09:00',{},now),null);assert.equal(validVisit('2027-02-30T12:00',{},now),null);assert.equal(localVisitInput('2026-12-20T00:00:00Z'),'2026-12-20T09:00');});
test('미선정 및 취소는 선정 인원에 포함되지 않음',()=>{for(const s of ['pending','not_selected','cancelled'])assert.equal(isOccupied(s),false);for(const s of ['selected','requested','confirmed','visited','submitted','revision','complete'])assert.equal(isOccupied(s),true);});
test('활동 그룹',()=>{assert.equal(activityGroup('pending'),'pending');assert.equal(activityGroup('confirmed'),'selected');assert.equal(activityGroup('revision'),'review');assert.equal(activityGroup('complete'),'complete');assert.equal(activityGroup('cancelled'),'inactive');});
test('방문 전 취소만 허용',()=>{assert.equal(mayCancel('pending',null,window,now),true);assert.equal(mayCancel('confirmed','2026-12-21T00:00:00Z',window,now),true);assert.equal(mayCancel('confirmed','2026-12-18T00:00:00Z',window,now),false);assert.equal(mayCancel('visited',null,window,now),false);assert.equal(mayCancel('selected',null,window,Date.parse('2026-12-25T00:00:00Z')),false);});

test('3순위를 입력하려면 2순위도 필요',()=>{const f=form();f.delete('visit2');assert.equal(applicationInput(f,window,now),null);});
