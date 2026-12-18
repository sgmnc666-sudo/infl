export default function ReviewEvidence({id,revision,hasImage}:{id:string;revision:number;hasImage:boolean}){
  if(!hasImage)return <p>첨부 이미지 없음</p>;
  const src='/api/review-image/'+encodeURIComponent(id)+'?revision='+revision;
  return <figure className="review-evidence">
    <a href={src} target="_blank" rel="noreferrer" aria-label="첨부한 후기 캡처 원본 보기"><img src={src} alt="제출된 후기 캡처" loading="lazy"/></a>
    <figcaption><a href={src} target="_blank" rel="noreferrer">원본 이미지 확대 보기</a></figcaption>
  </figure>;
}
