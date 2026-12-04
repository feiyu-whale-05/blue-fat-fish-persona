const bar=document.querySelector('.progress');
const top_=document.getElementById('toTop');
const onScroll=()=>{
  const h=document.documentElement;
  const p=h.scrollTop/(h.scrollHeight-h.clientHeight||1);
  bar.style.width=(p*100)+'%';
  top_.classList.toggle('on',h.scrollTop>600);
};
addEventListener('scroll',onScroll,{passive:true});onScroll();
top_.onclick=()=>scrollTo({top:0,behavior:'smooth'});

const toast=(msg)=>{
  const t=document.getElementById('toast');
  t.textContent=msg;t.classList.add('on');
  clearTimeout(t._timer);t._timer=setTimeout(()=>t.classList.remove('on'),1900);
};

const copyBtn=document.getElementById('copyBtn');
copyBtn?.addEventListener('click',async()=>{
  try{
    const res=await fetch('README.md',{cache:'no-store'});
    if(!res.ok) throw new Error('fetch failed');
    const text=await res.text();
    await navigator.clipboard.writeText(text);
    toast('已复制全文，去粘贴给模型吧');
  }catch(e){
    try{
      const res=await fetch('README.md',{cache:'no-store'});
      const text=await res.text();
      const ta=document.createElement('textarea');
      ta.value=text;ta.style.position='fixed';ta.style.opacity='0';
      document.body.appendChild(ta);ta.select();
      document.execCommand('copy');ta.remove();
      toast('已复制全文');
    }catch(_){toast('复制失败，请打开 README.md 手动复制');}
  }
});
