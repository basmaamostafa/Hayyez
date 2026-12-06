let started;
const K = 1.5; // tempo: the transformation itself plays 1.5x slower

export function runLoader() {
  return started ??= new Promise(resolve => {
    const loader = document.getElementById('loader');
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    let announced = false;
    function ready() {
      if (announced) return;
      announced = true;
      document.dispatchEvent(new CustomEvent('hayyez:ready'));
      resolve();
    }
    let seen = false;
    try {
      seen = sessionStorage.getItem('hayyez-loader') === '1';
      sessionStorage.setItem('hayyez-loader', '1');
    } catch { /* Private browsing can disable session storage. */ }
    if (!loader || seen || reduced.matches || !loader.animate) {
      ready();
      return;
    }
    let exitTimer;
    function finish() {
      clearTimeout(exitTimer);
      loader.hidden = true;
      loader.inert = true;
      reduced.removeEventListener('change',finish);
      ready();
    }
    loader.hidden = false;
    // The deadline also releases the hero if animation playback is interrupted.
    const deadline = setTimeout(finish,2150*K+300);
    reduced.addEventListener('change',finish,{once:true});
    const rise = 14 * 975 / loader.querySelector('svg').getBoundingClientRect().width;
    const ease = 'cubic-bezier(.16,1,.3,1)';
    function animate(selector, frames, duration, delay = 0) {
      return loader.querySelector(selector).animate(frames,{duration:duration*K,delay:delay*K,easing:ease,fill:'both'});
    }
    animate('.loader-paper',[{opacity:0},{opacity:.24}],420);
    animate('.loader-trace',[{strokeDashoffset:'1'},{strokeDashoffset:'0'}],740);
    animate('.loader-fill',[{clipPath:'inset(100% 0 0 0)'},{clipPath:'inset(0% 0 0 0)'}],480,490);
    animate('.loader-partition',[{opacity:0,transform:'translateX(-55px)'},{opacity:1,transform:'none'}],390,730);
    loader.querySelectorAll('.loader-depth').forEach((layer,i)=>{
      layer.animate([{opacity:0,transform:'translateY(0)'},{opacity:1,transform:'translateY('+(-rise*i/6)+'px)'}],
        {duration:330*K,delay:1030*K,easing:ease,fill:'both'});
    });
    animate('.loader-face',[{transform:'translateY(0)'},{transform:'translateY('+(-rise)+'px)'}],330,1030);
    exitTimer = setTimeout(()=>{
      const curtain = loader.animate([{clipPath:'inset(0 0 0% 0)'},{clipPath:'inset(0 0 100% 0)'}],
        {duration:520*1.2,easing:'cubic-bezier(.65,0,.35,1)',fill:'both'});
      ready();
      curtain.onfinish = ()=>{ clearTimeout(deadline); finish(); };
    },1450*K+120);
  });
}