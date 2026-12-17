(() => {
 const cover=document.querySelector('.pv-cover');
 const panel=document.querySelector('.pv-screen');
 if(!cover || !panel || !panel.showModal) return;
 cover.setAttribute('aria-haspopup','dialog');
 const close=panel.querySelector('.pv-close'), video=panel.querySelector('video');
 const captions = `WEBVTT

00:00:00.970 --> 00:00:03.930 line:0
手作りジャムには、自信がある。

00:00:04.320 --> 00:00:06.870 line:0
でも、どこに売ればいいんだろう。

00:00:08.220 --> 00:00:09.310 line:0
そんなとき、

00:00:09.310 --> 00:00:12.330 line:0
私たちが御社に代わって営業します。

00:00:12.730 --> 00:00:14.990 line:0
まず、商品の強みや、

00:00:14.990 --> 00:00:17.940 line:0
作れる量、納期を伺います。

00:00:18.410 --> 00:00:20.840 line:0
たとえば、少量ずつなら、

00:00:20.840 --> 00:00:23.370 line:0
地元の食品店に提案します。

00:00:24.340 --> 00:00:26.930 line:0
「まずは６個から試せますか？」

00:00:27.200 --> 00:00:29.400 line:0
お店の希望を伺います。

00:00:30.400 --> 00:00:32.890 line:0
材料費や送料を引いても、

00:00:32.890 --> 00:00:34.980 line:0
利益は残るでしょうか。

00:00:35.340 --> 00:00:37.830 line:0
取引の条件を一緒に確かめて、

00:00:38.110 --> 00:00:39.910 line:0
御社が決めた価格で、

00:00:39.910 --> 00:00:41.540 line:0
見積もりを出します。

00:00:42.060 --> 00:00:44.770 line:0
見積もりの後も、お店に連絡し、

00:00:44.770 --> 00:00:47.320 line:0
返事を聞いて条件をすり合わせます。

00:00:47.560 --> 00:00:49.440 line:0
受注までの進み具合と、

00:00:49.440 --> 00:00:52.120 line:0
次の対応を御社にお伝えします。

00:00:52.460 --> 00:00:54.620 line:0
何を任せるか決まっていなくても

00:00:54.620 --> 00:00:55.940 line:0
大丈夫です。

00:00:56.130 --> 00:00:59.830 line:0
まずは、EM PLANNINGにご相談ください。
`;
 function init(){
  // Use the embedded Japanese subtitles when supported. Otherwise add one WebVTT track.
  video.addEventListener('loadedmetadata', () => {
   const isCaption=t=>t.kind==='subtitles' || t.kind==='captions';
   if(Array.from(video.textTracks).some(isCaption))return;
   const fallback=document.createElement('track');
   fallback.kind='captions';fallback.label='日本語';fallback.srclang='ja';
   fallback.src=URL.createObjectURL(new Blob([captions],{type:'text/vtt'}));
   function onTrack({track}){
    if(track===fallback.track || !isCaption(track))return;
    video.textTracks.removeEventListener('addtrack',onTrack);
    const active=fallback.track.mode==='showing';
    fallback.remove();
    URL.revokeObjectURL(fallback.src);
    if(active)track.mode='showing';
   }
   video.textTracks.addEventListener('addtrack',onTrack);
   video.appendChild(fallback);
  },{once:true});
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
