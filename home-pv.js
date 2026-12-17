(() => {
 const cover=document.querySelector('.pv-cover');
 const panel=document.querySelector('.pv-screen');
 if(!cover || !panel || !panel.showModal) return;
 cover.setAttribute('aria-haspopup','dialog');
 const close=panel.querySelector('.pv-close'), video=panel.querySelector('video');
 const captions = `WEBVTT

00:00:00.740 --> 00:00:03.750
このジャム、どこに売ればいいんだろう？

00:00:05.120 --> 00:00:09.730
そんなとき、私たちが御社に代わって営業します。

00:00:10.410 --> 00:00:14.000
毎月、何個なら届けられそうですか？

00:00:15.250 --> 00:00:19.200
少量なら、地元の小さなお店に声をかけます。

00:00:20.140 --> 00:00:24.760
お店の方から「まずは６個から試せますか？」

00:00:25.500 --> 00:00:29.500
利益が残るか、一緒に確かめましょう。

00:00:30.400 --> 00:00:34.000
見積もりの後も、お店の反応をお伝えします。

00:00:35.230 --> 00:00:39.400
イーエムプランニング。お気軽にご相談ください。
`;
 function init(){
  const track=document.createElement('track');
  track.kind='captions';track.label='日本語';track.srclang='ja';
  track.src=URL.createObjectURL(new Blob([captions],{type:'text/vtt'}));
  video.appendChild(track);
  video.src=cover.href;
 }
 cover.addEventListener('click', e=>{
   if(e.button || e.metaKey || e.shiftKey || e.ctrlKey || e.altKey)return;
   e.preventDefault();
   panel.showModal();
   if(!video.hasAttribute('src'))init();
   if(video.ended)video.currentTime=0;
   video.play().catch(()=>{ /* The native controls also allow manual playback. */ });
 });
 video.addEventListener('error',()=>{panel.querySelector('.pv-error').hidden=false});
 close.addEventListener('click',()=>panel.close());
 panel.addEventListener('click', e=>{if(e.target===panel)panel.close()});
 panel.addEventListener('close',()=>{video.pause();cover.focus({preventScroll:true})});
 const introCTA=document.querySelector('.with-pv .btn-orange');
 if(introCTA && 'IntersectionObserver' in window){
  new IntersectionObserver(([entry])=>document.body.classList.toggle('pv-contact-visible',entry.isIntersecting)).observe(introCTA);
 }
})();
