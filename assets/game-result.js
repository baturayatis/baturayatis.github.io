/* Shared, accessible game result display. No analytics or network calls. */
(function(root){
  'use strict';
  const labels={win:'KAZANDIN!',loss:'KAYBETTİN',draw:'BERABERE',info:'OYUN BİTTİ'};
  const icons={win:'✓',loss:'×',draw:'=',info:'•'};
  const flashes=new WeakMap();
  function stop(node){
    const f=flashes.get(node);
    if(f){clearTimeout(f.timer);f.el.remove();flashes.delete(node)}
  }
  function clear(node){
    if(!node)return;
    stop(node);
    if(node.classList.contains('atis-result-card')){
      node.classList.remove('atis-result-card');delete node.dataset.outcome;delete node.dataset.resultKey;
      node.replaceChildren();
    }
  }
  function fill(node,kind,title,detail){
    node.classList.add('atis-result-card');node.dataset.outcome=kind;
    const icon=document.createElement('span');icon.className='atis-result-symbol';icon.textContent=icons[kind];icon.setAttribute('aria-hidden','true');
    const main=document.createElement('span');main.className='atis-result-copy';
    const heading=document.createElement('strong');heading.className='atis-result-title';heading.textContent=title;main.append(heading);
    if(detail){const text=document.createElement('span');text.className='atis-result-detail';text.textContent=detail;main.append(text)}
    node.replaceChildren(icon,main);
  }
  function show(node,kind,detail='',options={}){
    if(!node)return;
    kind=Object.hasOwn(labels,kind)?kind:'info';
    const title=options.title||labels[kind],key=[kind,title,detail].join('|');
    if(node.dataset.resultKey===key)return;
    stop(node);fill(node,kind,title,detail);node.dataset.resultKey=key;
    if(options.flash===false)return;
    // If the status panel is outside the viewport (often on phones), show a
    // temporary non-interactive duplicate. The inline result remains visible.
    const rect=node.getBoundingClientRect(),height=window.innerHeight;
    if(rect.top<0||rect.bottom>height){
      const el=document.createElement('div');fill(el,kind,title,detail);el.classList.add('atis-result-float');el.setAttribute('aria-hidden','true');
      (document.fullscreenElement||document.body).append(el);
      const timer=setTimeout(()=>{el.remove();flashes.delete(node)},4200);
      flashes.set(node,{el,timer});
    }
  }
  root.AtisGameResult={show,clear};
})(typeof globalThis!=='undefined'?globalThis:this);
