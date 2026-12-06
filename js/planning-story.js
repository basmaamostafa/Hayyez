// Closing CTA mark: the symbol walls rise as the section scrolls in.
export function setupStory(){
  gsap.matchMedia().add('(prefers-reduced-motion:no-preference)',()=>{
    gsap.fromTo('.closing-mark',{'--rise':0},{'--rise':1,ease:'none',scrollTrigger:{trigger:'#cta',start:'top 95%',end:'center 55%',scrub:true}});
  });
}
