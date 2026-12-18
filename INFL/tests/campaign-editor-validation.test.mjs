import test from 'node:test';
import assert from 'node:assert/strict';
import {campaignInput,parseSeoulTime,canEditCampaign,campaignImageType,MAX_CAMPAIGN_IMAGE_BYTES} from '../src/lib/campaign-editor-validation.ts';

const now=Date.parse('2026-12-18T00:00:00Z');
function valid(){
  const f=new FormData();
  for(const [k,v] of Object.entries({title:'테스트 매장',area:'구디',region:'구로구',address:'서울 구로구 테스트 주소',hours:'18:00~23:00',category:'술집·바',
    channel:'인스타그램',benefit:'음료 제공',description:'매장 소개',mission:'게시물 제출',capacity:'5',starts_at:'2026-12-20T09:00',
    closes_at:'2026-12-24T18:00',selection_at:'2026-12-25T10:00',visit_starts_at:'2026-12-26T10:00',
    visit_ends_at:'2026-12-30T18:00',review_due_at:'2027-01-03T23:59'}))f.set(k,v);
  return f;
}
test('정상 등록과 한국 시간 변환',()=>{const x=campaignInput(valid(),now);assert.equal(x?.starts,'2026-12-20T00:00:00.000Z');assert.equal(x?.capacity,5);});
test('네이버 블로그 허용',()=>{const f=valid();f.set('channel','블로그');assert.ok(campaignInput(f,now));});
test('지원하지 않는 채널 거부',()=>{const f=valid();f.set('channel','플레이스');assert.equal(campaignInput(f,now),null);});
for(const [key,value] of [
  ['title',''],['address',''],['capacity','0'],['capacity','1001'],['capacity','2.5'],
  ['category','무효'],['starts_at','2026-12-17T09:00'],['closes_at','2026-12-19T09:00'],
  ['selection_at','2026-12-23T09:00'],['visit_starts_at','2026-12-24T09:00'],
  ['visit_ends_at','2026-12-25T09:00'],['review_due_at','2026-12-29T09:00'],
]) test('잘못된 입력 거부 '+key+' '+value,()=>{const f=valid();f.set(key,value);assert.equal(campaignInput(f,now),null);});
test('실존하지 않는 날짜 및 형식 거부',()=>{assert.equal(parseSeoulTime('2027-02-30T12:00'),null);assert.equal(parseSeoulTime('2027-01-01T24:00'),null);assert.equal(parseSeoulTime('2027-01-01T09:00Z'),null);});
test('승인 전과 반려 상태만 수정 가능',()=>{assert.equal(canEditCampaign('pending'),true);assert.equal(canEditCampaign('rejected'),true);assert.equal(canEditCampaign('approved'),false);assert.equal(canEditCampaign('other'),false);});
test('대표 이미지 제한',()=>{assert.equal(campaignImageType(Uint8Array.from([255,216,255,0,0,0,0,0,0,0,255,217])),'image/jpeg');assert.equal(campaignImageType(new Uint8Array(MAX_CAMPAIGN_IMAGE_BYTES+1)),null);assert.equal(campaignImageType(new TextEncoder().encode('<script>abc</script>')),null);});
