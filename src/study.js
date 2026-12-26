// Only the opt-in study entry point installs observers. No telemetry or IDs.
export function study({events,flight,ui,director,buildings,reactions}){
  const $=s=>document.querySelector(s);
  const rating='<option value="">Wählen</option>'+[1,2,3,4,5].map(i=>'<option>'+i+'</option>').join('');
  const dialog=document.createElement('dialog');
  dialog.id='studyDialog';
  dialog.setAttribute('aria-labelledby','studyTitle');
  dialog.innerHTML=`
    <h2 id="studyTitle">Spieltest am Hafen</h2>
    <div id="briefing">
      <ol><li>Zünde eine Rakete.</li><li>Wechsle die Rakete und ihre Größe. Lass eine große Blüte aufgehen.</li>
      <li>Bring ein Gebäude zum Einsturz. Stelle den Hafen wieder her.</li>
      <li>Entwirf eine eigene kurze Show mit mindestens zwei Einträgen und spiele sie ab.</li></ol>
      <p>Du kannst jederzeit aufhören. Mit dem Start beginnt die Zeitmessung. „Test beenden“ öffnet den kurzen Fragebogen. Nur der Export speichert Zeiten und Antworten als Datei auf diesem Gerät. Es wird nichts gesendet.</p>
      <label>Durchgang<select id="studyPhase"><option value="first">Erster Kontakt</option><option value="followup">Nachtest</option></select></label>
      <button id="studyStart">Spieltest starten</button>
    </div>
    <form id="studyForm" autocomplete="off" hidden>
      <p>Bitte keine Namen, Kontaktdaten oder persönlichen Angaben eintragen.</p>
      <label><input type="checkbox" name="assisted"> Hilfe vor der ersten Zündung erhalten oder geöffnet</label>
      <label>Welche Hilfe war wann nötig? (optional)<textarea name="help" maxlength="400"></textarea></label>
      <label>Wie oft hast du aus eigenem Antrieb etwas wiederholt?<input name="repeats" min="0" max="999" type="number" required></label>
      <label>Spielspaß · 1 sehr gering bis 5 sehr hoch<select name="fun" required>${rating}</select></label>
      <label>Verständlichkeit · 1 sehr gering bis 5 sehr hoch<select name="clarity" required>${rating}</select></label>
      <label>Welche Szene hat dir besonders gefallen?<textarea name="favorite" maxlength="400" required></textarea></label>
      <label>Welcher Moment hat dich gestört?<textarea name="friction" maxlength="400" required></textarea></label>
      <label>Womit hing das zusammen?<select name="category" required>
        <option value="">Wählen</option><option value="start">Erster Start</option><option value="size">Rakete und Größe</option>
        <option value="aim">Zielen</option><option value="damage">Einsturz</option><option value="reset">Zurücksetzen</option>
        <option value="editor">Showeditor</option><option value="controls">Steuerung</option><option value="other">Sonstiges</option>
        <option value="none">Kein Problem</option></select></label>
      <button id="studyExport">Antworten als JSON speichern</button>
      <p role="status" id="studyNote"></p>
    </form>
    <button id="studyClose">Ohne Export schließen</button>`;
  const end=document.createElement('button');
  end.id='studyEnd';
  end.className='glass';
  end.hidden=true;
  end.textContent='Test beenden';
  document.body.append(dialog,end);
  let start,active=false,edited=false;
  const times={firstLaunch:null,variant:null,size:null,damage:null,collapse:null,reset:null,large:null,show:null};
  const mark=key=>{if(active) times[key]??=Math.ceil(performance.now()-start)/1000;};
  const form=$('#studyForm');
  const launch=flight.onLaunch;
  flight.onLaunch=r=>{
    launch(r);
    if(!r.intro && director.mode==='free') mark('firstLaunch');
  };
  events.addEventListener('burst',({detail:r})=>{
    if(!r.intro && r.size>=2 && director.mode==='free') mark('large');
  });
  const sample=()=>{
    if(!active || director.mode!=='free') return;
    if(ui.state.type!==0) mark('variant');
    if(buildings.some(b=>b.damage.state!=='intact') || reactions.history.length) mark('damage');
    if(buildings.some(b=>b.damage.state==='ruin')) mark('collapse');
  };
  let prior;
  const changes=['cueAdd','cueApply','cueCopy','cueRemove'];
  document.addEventListener('click',e=>{
    if(active && changes.includes(e.target.closest('button')?.id)) prior=JSON.stringify(director.editor.show.events);
  },true);
  document.addEventListener('click',e=>{
    if(!active) return;
    const id=e.target.closest('button')?.id;
    if(id==='help' && times.firstLaunch===null) form.elements.assisted.checked=true;
    if(id==='reset' && times.damage!==null) mark('reset');
    if(id==='more' || id==='less') mark('size');
    if(changes.includes(id) && prior!==JSON.stringify(director.editor.show.events)) edited=true;
    if(['showNew','showExample','showLoad'].includes(id)) edited=false;
    if(id==='showPlay' && edited && director.mode==='show' && director.editor.show.events.length>=2) mark('show');
    sample();
  });
  $('#studyStart').onclick=()=>{
    start=performance.now();
    end.hidden=false;
    active=true;
    dialog.close();
    $('#view').tabIndex=-1;
    $('#view').focus({preventScroll:true});
  };
  end.onclick=()=>{
    active=false;
    end.hidden=true;
    director.stop();
    $('#briefing').hidden=true;
    form.hidden=false;
    dialog.showModal();
  };
  $('#studyClose').onclick=()=>dialog.close();
  form.onsubmit=e=>{
    e.preventDefault();
    const data=new FormData(form);
    const report={version:1,phase:$('#studyPhase').value,...times,assisted:data.has('assisted')};
    for(const key of ['fun','clarity','repeats']) report[key]=Number(data.get(key));
    for(const key of ['help','favorite','friction','category']){
      report[key]=data.get(key).trim();
      if(key!=='help' && !report[key]) return form.elements[key].focus();
    }
    const a=document.createElement('a');
    a.href=URL.createObjectURL(new Blob([JSON.stringify(report,null,2)],{type:'application/json'}));
    a.download='Firework-Spieltest.json';
    a.click();
    setTimeout(()=>URL.revokeObjectURL(a.href),10000);
    $('#studyNote').textContent='Export angefordert. Bitte die Datei prüfen. Für den nächsten Test die Seite neu laden.';
    $('#studyClose').textContent='Schließen';
  };
  dialog.showModal();
  return sample;
}
