import React, {useEffect, useRef, useState} from 'react';
import {createRoot} from 'react-dom/client';
import {createPortal} from 'react-dom';
import {createClient} from '@supabase/supabase-js';
import {ArrowLeft, ArrowRight, GripVertical, LoaderCircle, Mic, MoreHorizontal, Pencil, X} from 'lucide-react';
import DOMPurify from 'dompurify';
import packageInfo from '../package.json';
import './styles.css';
import {parseDictation} from './dictation.js';

const supabase=createClient(import.meta.env.VITE_SUPABASE_URL,import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY);
const formatTimestamp=value=>new Intl.DateTimeFormat(undefined,{weekday:'short',month:'numeric',day:'numeric',hour:'numeric',minute:'2-digit'}).format(new Date(value));
const mergeSpeechResults=results=>{let words=[];for(let i=0;i<results.length;i++){const next=results[i][0].transcript.trim().split(/\s+/).filter(Boolean);if(!next.length)continue;const clean=word=>word.toLocaleLowerCase().replace(/[^\p{L}\p{N}']/gu,'');const currentKey=words.map(clean),nextKey=next.map(clean);const prefixLength=Math.min(currentKey.length,nextKey.length);let sharedPrefix=0;while(sharedPrefix<prefixLength&&currentKey[sharedPrefix]===nextKey[sharedPrefix])sharedPrefix++;if(sharedPrefix>=Math.min(3,Math.ceil(prefixLength*.6))){if(next.length>=words.length)words=next;continue}let overlap=Math.min(words.length,next.length);while(overlap>0&&!currentKey.slice(-overlap).every((word,index)=>word===nextKey[index]))overlap--;words=[...words,...next.slice(overlap)]}return words.join(' ')};
const formatDateStamp=(date=new Date())=>`${date.getMonth()+1}-${date.getDate()}, ${date.getFullYear()} ${['Sun','Mon','Tue','Wed','Thu','Fri','Sat'][date.getDay()]}. ${date.getHours()%12||12}:${String(date.getMinutes()).padStart(2,'0')} ${date.getHours()<12?'am':'pm'}`;
const capitalizeFirstLetter=text=>text.trim().replace(/\p{L}/u,letter=>letter.toLocaleUpperCase());
const correctDictation=text=>text.replace(/\bcarrie\s+g(?:ee)?\b/gi,'Keri Gee').replace(/\baubrey\b/gi,'Aubree');

function Editable({value,onSave,placeholder,emphasis=false,autoFocus=false,clearOnSave=false,voice=false}){
 const [text,setText]=useState(value||''); const [saving,setSaving]=useState(false); const [listening,setListening]=useState(false); const ref=useRef(null); const savingRef=useRef(false); const recognitionRef=useRef(null); const voiceLimit=useRef(null); const silenceTimer=useRef(null); const tapTimer=useRef(null); const lastTap=useRef(0); const voiceText=useRef(''); const cancelVoice=useRef(false); const heardSpeech=useRef(false);
 useEffect(()=>setText(value||''),[value]);
 useEffect(()=>{const field=ref.current;if(!field)return;const resize=()=>{field.style.height='auto';field.style.height=`${field.scrollHeight+field.offsetHeight-field.clientHeight}px`};resize();let width=field.clientWidth;const observer=new ResizeObserver(()=>{if(field.clientWidth===width)return;width=field.clientWidth;resize()});observer.observe(field);return()=>observer.disconnect()},[text]);
 useEffect(()=>()=>{clearTimeout(tapTimer.current);clearTimeout(voiceLimit.current);clearTimeout(silenceTimer.current);recognitionRef.current?.abort()},[]);
 const save=async()=>{const clean=text.trim();if(savingRef.current||clean===value||!clean)return;savingRef.current=true;setSaving(true);if(clearOnSave)setText('');try{await onSave(clean)}catch{if(clearOnSave)setText(clean)}finally{savingRef.current=false;setSaving(false)}};
 const stopVoice=(shouldSave=false)=>{cancelVoice.current=!shouldSave;clearTimeout(voiceLimit.current);clearTimeout(silenceTimer.current);recognitionRef.current?.stop()};
 const startVoice=()=>{const SpeechRecognition=window.SpeechRecognition||window.webkitSpeechRecognition;if(!SpeechRecognition)return;if(recognitionRef.current)return;const recognition=new SpeechRecognition();const startingText=text.trim();let lastSpeechAt=0;voiceText.current=startingText;cancelVoice.current=false;heardSpeech.current=false;recognitionRef.current=recognition;recognition.continuous=true;recognition.interimResults=true;recognition.lang=navigator.language||'en-US';const resetSilence=()=>{clearTimeout(silenceTimer.current);silenceTimer.current=setTimeout(()=>stopVoice(true),3000)};const saveTranscript=async()=>{if(cancelVoice.current||!heardSpeech.current)return;const parsed=parseDictation(voiceText.current);const clean=capitalizeFirstLetter(parsed.text);setText(clearOnSave?'':clean);if(!clean||(clean===value&&parsed.category===undefined))return;savingRef.current=true;setSaving(true);try{await onSave(clean,parsed.category)}catch{setText(clean)}finally{savingRef.current=false;setSaving(false)}};recognition.onstart=()=>{setListening(true);resetSilence();voiceLimit.current=setTimeout(()=>stopVoice(true),10000)};recognition.onresult=event=>{const transcript=correctDictation(mergeSpeechResults(event.results));const combined=[startingText,transcript].filter(Boolean).join(' ');heardSpeech.current=Boolean(transcript);lastSpeechAt=Date.now();voiceText.current=combined;setText(combined);resetSilence()};recognition.onend=()=>{clearTimeout(voiceLimit.current);clearTimeout(silenceTimer.current);recognitionRef.current=null;setListening(false);if(cancelVoice.current||!heardSpeech.current)return;const remaining=Math.max(0,3000-(Date.now()-lastSpeechAt));silenceTimer.current=setTimeout(saveTranscript,remaining)};recognition.start()};
 const handleVoiceTap=()=>{if(!voice)return;const now=Date.now();if(now-lastTap.current<350){clearTimeout(tapTimer.current);lastTap.current=0;stopVoice();return}lastTap.current=now;clearTimeout(tapTimer.current);tapTimer.current=setTimeout(()=>{lastTap.current=0;startVoice()},350)};
 return <div className={'editable '+(emphasis?'emphasis ':'')+(listening?'listening':'')}><textarea ref={ref} autoFocus={autoFocus} rows="1" value={text} placeholder={listening?'Listening…':placeholder} onPointerUp={handleVoiceTap} onChange={e=>setText(e.target.value)} onBlur={save} onKeyDown={e=>{if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();e.currentTarget.blur()}}}/>{voice&&<Mic className="inline-voice-icon" size={17}/>} {saving&&<LoaderCircle className="spin" size={15}/>}</div>
}


const sanitize=html=>DOMPurify.sanitize(html,{ALLOWED_TAGS:['p','div','br','strong','b','em','i','u','ul','ol','li'],ALLOWED_ATTR:[]});
const entryHtml=(value,html)=>html!=null?sanitize(html):String(value||'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/\n/g,'<br>');

function webUrl(value){
 try{
  const url=new URL(value.trim());
  return url.protocol==='https:'||url.protocol==='http:'?url.href:null;
 }catch{return null}
}

function readCardNote(html){
 const template=document.createElement('template');
 template.innerHTML=html||'';
 const list=Array.from(template.content.children).find(element=>element.matches('ul[data-note-links]'));
 const links=new Map();
 for(const anchor of list?.querySelectorAll('a[href]')||[]){
  const url=webUrl(anchor.getAttribute('href'));
  if(url&&!links.has(url)){
   const label=anchor.textContent.trim();
   links.set(url,{url,name:label===url?'':label});
  }
 }
 list?.remove();
 return {body:sanitize(template.innerHTML),links:[...links.values()]};
}

function writeCardNote(body,links){
 if(!links.length)return body;
 // Keep links with the existing rich-text note so both save in one update.
 const list=document.createElement('ul');
 list.setAttribute('data-note-links','');
 for(const {url,name} of links){
  const item=document.createElement('li');
  const link=document.createElement('a');
  link.href=url;
  link.textContent=name||url;
  item.append(link);
  list.append(item);
 }
 return body+list.outerHTML;
}

function Entry({value,html,onSave,onTitleSave,emphasis=false,kind='card'}){
 const [expanded,setExpanded]=useState(false),[status,setStatus]=useState(''),[problem,setProblem]=useState('');
 const [links,setLinks]=useState([]),[urlDraft,setUrlDraft]=useState(''),[linkError,setLinkError]=useState('');
 const [nameDraft,setNameDraft]=useState(''),[editingLink,setEditingLink]=useState(null);
 const dialog=useRef(null),trigger=useRef(null);
 const linkName=useRef(null);
 const editor=useRef(null),timer=useRef(null),queue=useRef(Promise.resolve()),lastSaved=useRef(''),saveSession=useRef(null);
 const initialBody=useRef(''),linksDraft=useRef([]);
 const resetLinkForm=()=>{
  setUrlDraft('');
  setNameDraft('');
  setEditingLink(null);
  setLinkError('');
 };
 const openEditor=()=>{
  const note=readCardNote(html);
  initialBody.current=note.body;
  linksDraft.current=note.links;
  lastSaved.current=writeCardNote(note.body,note.links);
  saveSession.current=onSave;
  setLinks(note.links);
  resetLinkForm();
  setStatus('');
  setProblem('');
  setExpanded(true);
 };
 useEffect(()=>{if(!expanded)return;const previousOverflow=document.body.style.overflow;document.body.style.overflow='hidden';dialog.current.showModal();editor.current.innerHTML=initialBody.current;editor.current.focus();return()=>{document.body.style.overflow=previousOverflow;trigger.current?.focus()}},[expanded]);
 useEffect(()=>()=>clearTimeout(timer.current),[]);
 const save=()=>{
  clearTimeout(timer.current);
  if(!editor.current)return queue.current;
  const plain=editor.current.innerText.trim(),saveEntry=saveSession.current;
  const rich=writeCardNote(plain?sanitize(editor.current.innerHTML):'',linksDraft.current);
  if(!saveEntry)return Promise.resolve(false);
  setStatus('Saving…');setProblem('');
  const task=queue.current.then(async()=>{if(rich===lastSaved.current){setStatus('Saved');return true;}try{await saveEntry(plain,rich);lastSaved.current=rich;setStatus('Saved');return true}catch(error){setStatus('');setProblem(error.message||'Could not save. Try again.');return false}});
  queue.current=task;return task;
 };
 const closeEditor=async()=>{
  const currentEditor=editor.current;
  const body=currentEditor.innerHTML,savedLinks=linksDraft.current;
  if(await save()&&editor.current===currentEditor&&currentEditor.innerHTML===body&&linksDraft.current===savedLinks)setExpanded(false);
 };
 const insertDateStamp=()=>{editor.current.focus();document.execCommand('insertHTML',false,`<strong>${formatDateStamp()}</strong><br><br><br>`);if(document.queryCommandState('bold'))document.execCommand('bold');changed()};
 const changed=()=>{setStatus('Unsaved');clearTimeout(timer.current);timer.current=setTimeout(save,600)};
 const changeLinks=next=>{
  linksDraft.current=next;
  setLinks(next);
  save();
 };
 const submitLink=event=>{
  event.preventDefault();
  const url=webUrl(urlDraft);
  if(!url){setLinkError('Enter a URL starting with https:// or http://.');return}
  if(url!==editingLink&&linksDraft.current.some(link=>link.url===url)){setLinkError('This link is already attached.');return}
  const link={url,name:nameDraft.trim()};
  changeLinks(editingLink?linksDraft.current.map(current=>current.url===editingLink?link:current):[...linksDraft.current,link]);
  resetLinkForm();
 };
 const editLink=(url,name)=>{
  setEditingLink(url);
  setUrlDraft(url);
  setNameDraft(name);
  setLinkError('');
  linkName.current.focus();
 };
 const removeLink=url=>{
  if(editingLink===url)resetLinkForm();
  changeLinks(linksDraft.current.filter(link=>link.url!==url));
 };
 return <div className={'entry '+(expanded?'expanded':'')}>
  {expanded&&createPortal(<dialog ref={dialog} className="entry-dialog" aria-label={`Edit ${kind}`} onCancel={event=>{event.preventDefault();closeEditor()}}><div className="entry-dialog-heading">Card note<button type="button" className="close-entry" aria-label="Close card editor" onClick={closeEditor}><X size={22}/></button></div><label className="card-title-editor">Card title<Editable value={value} onSave={onTitleSave} placeholder="Card title"/></label><p className="note-save-hint">Notes and links save automatically.</p>
    <div className="card-note-layout">
     <div className="card-note-body"><div className="rich-toolbar" role="toolbar" aria-label="Text formatting">{[['bold','Bold','B'],['italic','Italic','I'],['underline','Underline','U'],['insertUnorderedList','Bulleted list','• List'],['insertOrderedList','Numbered list','1. List']].map(([command,label,text])=><button key={command} type="button" aria-label={label} onMouseDown={e=>e.preventDefault()} onClick={()=>{editor.current.focus();document.execCommand(command);changed()}}>{text}</button>)}<button type="button" aria-label="Insert date stamp" onMouseDown={event=>event.preventDefault()} onClick={insertDateStamp}>Date stamp</button></div><div ref={editor} className={'rich-editor '+(emphasis?'emphasis':'')} contentEditable suppressContentEditableWarning role="textbox" aria-label="Edit entry" aria-multiline="true" onInput={changed} onBlur={()=>{save()}} onPaste={event=>{event.preventDefault();document.execCommand('insertHTML',false,sanitize(event.clipboardData.getData('text/html'))||entryHtml(event.clipboardData.getData('text/plain')));changed()}}/></div>
     <aside className="card-links" aria-label="Card links">
      <h2>Links</h2>
      <form className="card-link-form" onSubmit={submitLink} noValidate>
       <label>Link name <span>(optional)</span>
        <input ref={linkName} type="text" placeholder="Example website" value={nameDraft} onChange={event=>setNameDraft(event.target.value)}/>
       </label>
       <label>Link URL
        <input type="url" aria-invalid={Boolean(linkError)} placeholder="https://example.com" value={urlDraft} onChange={event=>{setUrlDraft(event.target.value);setLinkError('')}}/>
       </label>
       <div className="card-link-actions">
        <button type="submit">{editingLink?'Save link':'Add link'}</button>
        {editingLink&&<button type="button" onClick={resetLinkForm}>Cancel</button>}
       </div>
       {linkError&&<div className="link-error" role="alert">{linkError}</div>}
      </form>
      {links.length>0&&<ul>{links.map(({url,name})=><li key={url}>
       <a href={url} title={url} target="_blank" rel="noopener noreferrer">{name||url}</a>
       <button type="button" aria-label={`Edit link ${name||url}`} onClick={()=>editLink(url,name)}><Pencil size={16}/></button>
       <button type="button" aria-label={`Remove link ${name||url}`} onClick={()=>removeLink(url)}><X size={16}/></button>
      </li>)}</ul>}
     </aside>
    </div>
    <div className="editor-status" role="status">{problem||status}{problem&&<button onClick={save}>Retry</button>}</div></dialog>,document.body)}<button ref={trigger} className={'entry-preview '+(emphasis?'emphasis':'')} onClick={openEditor} aria-label={`Edit ${kind}: ${value}`} aria-haspopup="dialog" aria-expanded={expanded}><span dangerouslySetInnerHTML={{__html:entryHtml(value)}}/></button>
 </div>
}

function CardMeta({record,onComplete,onPrevious}){
 const [saving,setSaving]=useState(false),[checked,setChecked]=useState(Boolean(record.completed));
 useEffect(()=>setChecked(Boolean(record.completed)),[record.completed]);
 return <div className="card-meta">{onPrevious&&<button className="previous-card" onClick={onPrevious} title="Show previous card" aria-label="Show previous card"><ArrowLeft size={16}/></button>}<time dateTime={record.created_at}>{formatTimestamp(record.created_at)}</time><label className="complete-control" title="Complete"><input type="checkbox" aria-label="Complete entry" checked={checked} disabled={saving} onChange={async event=>{const next=event.target.checked;setChecked(next);setSaving(true);try{await onComplete(next)}catch{setChecked(Boolean(record.completed))}finally{setSaving(false)}}}/></label></div>
}

function CategoryInput({value,onSave}){
 const [text,setText]=useState(value||''),[saving,setSaving]=useState(false);
 useEffect(()=>setText(value||''),[value]);
 const save=async()=>{const category=text.trim();setText(category);if(saving||category===(value||''))return;setSaving(true);try{await onSave(category)}catch{setText(value||'')}finally{setSaving(false)}};
 return <label className="row-category"><input aria-label="Row category" list="categories" maxLength={80} placeholder="Uncategorized" value={text} disabled={saving} onChange={event=>setText(event.target.value)} onBlur={save} onKeyDown={event=>{if(event.key==='Enter'){event.preventDefault();event.currentTarget.blur()}}}/></label>
}

const isCompletedRow=item=>Boolean(item.completed||item.kanban_notes.some(note=>note.completed));

function App(){
 const [items,setItems]=useState([]),[loading,setLoading]=useState(true),[newItem,setNewItem]=useState(''),[adding,setAdding]=useState(false),[listening,setListening]=useState(false),[error,setError]=useState('');
 const [customCategory,setCustomCategory]=useState(false);
 const [newCategory,setNewCategory]=useState(''),[categoryFilter,setCategoryFilter]=useState('*');
 const [showArchived,setShowArchived]=useState(false),[archivingId,setArchivingId]=useState(null);
 const [selectedRow,setSelectedRow]=useState(null),[draggedRow,setDraggedRow]=useState(null),[dropRow,setDropRow]=useState(null);
 const [deletingId,setDeletingId]=useState(null);
 const rowGesture=useRef(null),suppressCardClick=useRef(false),boardShell=useRef(null),savingOrder=useRef(false),itemsRef=useRef([]),loadId=useRef(0);
 const recognitionRef=useRef(null); const voiceLimitTimer=useRef(null); const silenceTimer=useRef(null); const lastTap=useRef(0); const voiceText=useRef(''); const cancelVoice=useRef(false); const heardSpeech=useRef(false);
 useEffect(()=>{itemsRef.current=items},[items]);
 const load=async()=>{if(savingOrder.current)return;const requestId=++loadId.current;const {data,error}=await supabase.from('kanban_items').select('*, kanban_notes(*)').order('position').order('position',{referencedTable:'kanban_notes'});if(requestId!==loadId.current||savingOrder.current)return;if(error)setError(error.message);else setItems((data||[]).map(item=>({
  ...item,
  kanban_notes:item.kanban_notes.sort((a,b)=>new Date(b.created_at)-new Date(a.created_at))
 })));setLoading(false)};
 useEffect(()=>{load();const channel=supabase.channel('board').on('postgres_changes',{event:'*',schema:'public',table:'kanban_items'},load).on('postgres_changes',{event:'*',schema:'public',table:'kanban_notes'},load).subscribe();return()=>supabase.removeChannel(channel)},[]);
 useEffect(()=>()=>{clearTimeout(voiceLimitTimer.current);clearTimeout(silenceTimer.current);recognitionRef.current?.abort()},[]);
 const saveNewItem=async(rawTitle,category=newCategory)=>{const title=rawTitle.trim();if(!title)return;setAdding(true);const {error}=await supabase.from('kanban_items').insert({title,category:category.trim(),position:Math.min(0,...itemsRef.current.map(item=>item.position))-1});if(error)setError(error.message);else{setNewItem('');await load()}setAdding(false)};
 const addItem=async e=>{e.preventDefault();stopVoice(false);await saveNewItem(newItem)};
 const saveCard=async(table,id,patch)=>{const {error}=await supabase.from(table).update(patch).eq('id',id).select('id').single();if(error){setError(error.message);throw error}await load()};
 const updateItem=(id,rich_text)=>saveCard('kanban_items',id,{rich_text});
 const updateNote=(id,rich_text)=>saveCard('kanban_notes',id,{rich_text});
 const completeCard=(table,id,completed)=>saveCard(table,id,{completed});
 const addNote=async(itemId,position,content)=>{const {error}=await supabase.from('kanban_notes').insert({item_id:itemId,content,position});if(error){setError(error.message);throw error}await load()};
 const setArchived=async(item,archived)=>{setArchivingId(item.id);try{await saveCard('kanban_items',item.id,{archived,later:false});setSelectedRow(null)}catch{/* saveCard reports the error. */}finally{setArchivingId(null)}};
 const deleteRow=async item=>{
  if(deletingId||!window.confirm(`Permanently delete “${item.title}” and all its updates?`))return;
  setDeletingId(item.id);
  try{
   const {error}=await supabase.from('kanban_items').delete().eq('id',item.id).select('id').single();
   if(error)throw error;
   setItems(current=>current.filter(row=>row.id!==item.id));
   setSelectedRow(current=>current===item.id?null:current);
   await load();
  }catch(error){setError(error.message||'Could not delete the row.')}
  finally{setDeletingId(null)}
 };
 const showAdjacentCard=(event,direction)=>{
  const current=event.currentTarget.closest('.cell');
  const row=current.closest('.row');
  const cards=[...row.querySelectorAll('.cell')];
  const target=cards[cards.indexOf(current)+direction];
  if(target)row.scrollTo({left:row.scrollLeft+target.getBoundingClientRect().left-row.getBoundingClientRect().left,behavior:'smooth'});
 };
 const moveRow=async(fromId,toId)=>{
  if(savingOrder.current||!toId||fromId===toId)return;
  const current=itemsRef.current;
  const from=current.findIndex(item=>item.id===fromId);
  const to=current.findIndex(item=>item.id===toId);
  if(from<0||to<0||isCompletedRow(current[from])!==isCompletedRow(current[to]))return;
  const reordered=[...current];
  const [moved]=reordered.splice(from,1);
  reordered.splice(to,0,moved);
  savingOrder.current=true;
  itemsRef.current=reordered;
  setItems(reordered);
  try{
   const results=await Promise.all(reordered.map((item,position)=>
    item.position===position?null:supabase.from('kanban_items').update({position}).eq('id',item.id)
   ));
   const failed=results.find(result=>result?.error);
   if(failed)throw failed.error;
  }catch(error){setError(error.message||'Could not save row order.')}
  finally{savingOrder.current=false;await load()}
 };
 const isCardSurface=target=>Boolean(target.closest('.item-cell,.note-cell')&&
  (!target.closest('button,input,textarea,select,a,label,dialog,[contenteditable]')||target.closest('.entry-preview')));
 useEffect(()=>{
  const board=boardShell.current;
  const preventDragScroll=event=>{if(rowGesture.current?.active&&event.cancelable)event.preventDefault()};
  board.addEventListener('touchmove',preventDragScroll,{passive:false});
  return()=>{board.removeEventListener('touchmove',preventDragScroll);clearTimeout(rowGesture.current?.timer)};
 },[]);
 const rowAtPointer=event=>document.elementFromPoint(event.clientX,event.clientY)?.closest('.row')?.dataset.rowId;
 const startRowDrag=(itemId,event)=>{
  if(event.button!==0||!event.isPrimary||rowGesture.current)return;
  suppressCardClick.current=false;
  if(savingOrder.current||!isCardSurface(event.target))return;
  const {target,pointerId,clientX,clientY}=event;
  const gesture={itemId,pointerId,clientX,clientY,active:false};
  gesture.timer=setTimeout(()=>{
   gesture.active=true;
   setSelectedRow(null);
   setDraggedRow(itemId);
  },400);
  rowGesture.current=gesture;
  target.setPointerCapture(pointerId);
 };
 const trackRowDrag=event=>{
  const gesture=rowGesture.current;
  if(!gesture||event.pointerId!==gesture.pointerId)return;
  if(!gesture.active){
   if(Math.hypot(event.clientX-gesture.clientX,event.clientY-gesture.clientY)>8){
    clearTimeout(gesture.timer);
    rowGesture.current=null;
   }
   return;
  }
  const target=rowAtPointer(event);
  setDropRow(target===gesture.itemId?null:target);
 };
 const endRowDrag=event=>{
  const gesture=rowGesture.current;
  if(!gesture||event.pointerId!==gesture.pointerId)return;
  clearTimeout(gesture.timer);
  rowGesture.current=null;
  if(!gesture.active)return;
  setDraggedRow(null);
  setDropRow(null);
  suppressCardClick.current=true;
  if(event.type==='pointerup')moveRow(gesture.itemId,rowAtPointer(event));
 };
 const handleGripTap=itemId=>{
  if(savingOrder.current)return;
  if(!selectedRow){setSelectedRow(itemId);navigator.vibrate?.(20);return}
  setSelectedRow(null);
  moveRow(selectedRow,itemId);
 };
 const stopVoice=(shouldSave=false)=>{cancelVoice.current=!shouldSave;clearTimeout(voiceLimitTimer.current);clearTimeout(silenceTimer.current);recognitionRef.current?.stop()};
 const resetSilenceTimer=()=>{clearTimeout(silenceTimer.current);silenceTimer.current=setTimeout(()=>stopVoice(true),3000)};
 const startVoice=(onOpen=false)=>{const SpeechRecognition=window.SpeechRecognition||window.webkitSpeechRecognition;if(!SpeechRecognition){if(!onOpen)setError('Voice dictation is not supported by this browser.');return}if(recognitionRef.current||listening)return;const recognition=new SpeechRecognition();const startingText=newItem.trim();let lastSpeechAt=0;voiceText.current=startingText;cancelVoice.current=false;heardSpeech.current=false;recognitionRef.current=recognition;recognition.continuous=true;recognition.interimResults=true;recognition.lang=navigator.language||'en-US';recognition.onstart=()=>{setListening(true);resetSilenceTimer();voiceLimitTimer.current=setTimeout(()=>stopVoice(true),10000)};recognition.onresult=event=>{const transcript=correctDictation(mergeSpeechResults(event.results));const combined=[startingText,transcript].filter(Boolean).join(' ');heardSpeech.current=Boolean(transcript);lastSpeechAt=Date.now();voiceText.current=combined;setNewItem(combined);resetSilenceTimer()};recognition.onerror=event=>{if(!onOpen&&!['aborted','no-speech'].includes(event.error))setError(`Voice dictation: ${event.error}`)};recognition.onend=()=>{clearTimeout(voiceLimitTimer.current);clearTimeout(silenceTimer.current);recognitionRef.current=null;setListening(false);if(cancelVoice.current||!heardSpeech.current)return;const remaining=Math.max(0,3000-(Date.now()-lastSpeechAt));silenceTimer.current=setTimeout(async()=>{const parsed=parseDictation(voiceText.current);const clean=capitalizeFirstLetter(parsed.text);setNewItem(clean);if(parsed.category!==undefined){setNewCategory(parsed.category);setCustomCategory(false)}await saveNewItem(clean,parsed.category??newCategory)},remaining)};try{recognition.start()}catch{recognitionRef.current=null;setListening(false)}};
 useEffect(()=>{startVoice(true)},[]);
 const handleVoiceTap=()=>{
  const now=Date.now();
  if(now-lastTap.current<350){lastTap.current=0;if(recognitionRef.current)stopVoice();return}
  lastTap.current=now;
  startVoice();
 };
 const categories=[...new Set(items.map(item=>item.category||'').filter(Boolean))].sort((a,b)=>a.localeCompare(b));
 const visibleItems=items.filter(item=>Boolean(item.archived)===showArchived&&(categoryFilter==='*'||(item.category||'')===(categoryFilter===''?'':categoryFilter.slice(9)))).sort((a,b)=>Number(isCompletedRow(a))-Number(isCompletedRow(b)));
 const archivedCount=items.filter(item=>item.archived).length;
 return <main className={selectedRow?'drag-active':''}>
  {!showArchived&&<form className={`new-item sticky-new-item ${listening?'listening':''}`} onSubmit={addItem}><div className="new-item-title"><input aria-label="New item" disabled={adding} value={newItem} onChange={e=>setNewItem(e.target.value)} onClick={handleVoiceTap} placeholder={listening?'Listening… speak now':adding?'Adding…':'Tap to dictate or type a new item…'}/><Mic className="voice-icon" size={20}/></div><div className="new-category"><select aria-label="Category" disabled={adding} value={customCategory?'new':newCategory?'category:'+newCategory:''} onChange={event=>{const value=event.target.value;setCustomCategory(value==='new');setNewCategory(value.startsWith('category:')?value.slice(9):'')}}><option value=""></option>{categories.map(category=><option key={category} value={'category:'+category}>{category}</option>)}<option value="new">+ New category…</option></select>{customCategory&&<input aria-label="New category" autoFocus maxLength={80} disabled={adding} value={newCategory} onChange={event=>setNewCategory(event.target.value)} placeholder="Enter new category"/>}</div><button className="add-item-button" disabled={adding||!newItem.trim()} type="submit">Add</button></form>}
  <nav className="view-switcher" aria-label="Board views"><label className="category-filter"><select aria-label="Categories" value={categoryFilter} onChange={event=>{setCategoryFilter(event.target.value);setSelectedRow(null)}}><option value="*">All categories</option><option value="">Uncategorized</option>{[...new Set([...categories,...(categoryFilter&&categoryFilter!=='*'?[categoryFilter.slice(9)]:[])])].map(category=><option key={category} value={'category:'+category}>{category}</option>)}</select></label><button aria-pressed={showArchived} onClick={()=>{setShowArchived(current=>!current);setSelectedRow(null)}}>Archived ({archivedCount})</button><span className="app-version" aria-label={`Version ${packageInfo.version}`}>v{packageInfo.version}</span></nav>
  <datalist id="categories">{categories.map(category=><option key={category} value={category}/>)}</datalist>
  {selectedRow&&<p className="move-instructions" role="status">Select the destination handle to move this row. Select the same handle to cancel.</p>}
  <section className="board-shell" ref={boardShell}>
   {loading?<div className="loading"><LoaderCircle className="spin"/>Loading your board…</div>:<>
    <div className="board">
     {visibleItems.map(item=><div className={`row ${selectedRow===item.id?'selected':''} ${draggedRow===item.id?'dragging':''} ${dropRow===item.id?'drop-target':''}`} data-row-id={item.id} key={item.id}
      onPointerDown={event=>startRowDrag(item.id,event)} onPointerMove={trackRowDrag} onPointerUp={endRowDrag}
      onPointerCancel={endRowDrag} onLostPointerCapture={endRowDrag}
      onContextMenu={event=>{if(isCardSurface(event.target))event.preventDefault()}}
      onClickCapture={event=>{
       if(suppressCardClick.current&&event.detail!==0){suppressCardClick.current=false;event.stopPropagation();event.preventDefault()}
      }}>
      <div className={`cell item-cell ${item.completed?'completed':''} ${item.kanban_notes.length===0?'last-entry':''}`} title={item.title} onClick={event=>{if(event.target===event.currentTarget)event.currentTarget.querySelector('.entry-preview')?.click()}}><button className="drag-handle" title={selectedRow===item.id?'Cancel move':selectedRow?'Move selected row here':'Select row to move'} aria-label={selectedRow===item.id?'Cancel move':selectedRow?'Move selected row here':'Select row to move'} aria-pressed={selectedRow===item.id} onClick={()=>handleGripTap(item.id)}><GripVertical size={20}/></button><div className="first-card-header"><CardMeta record={item} onComplete={v=>completeCard('kanban_items',item.id,v)}/><div className="first-card-actions">{item.kanban_notes.length>0&&<button className="next-card" onClick={event=>showAdjacentCard(event,1)} title="Show next card" aria-label="Show next card"><ArrowRight size={16}/></button>}<button type="button" className="delete-row mobile-delete" disabled={Boolean(deletingId)} title="Delete entire row" aria-label="Delete entire row" onClick={()=>deleteRow(item)}>DL</button><a className="dayflow-link" href="https://esemmelman.github.io/DayFlow/" target="_blank" rel="noopener noreferrer" aria-label="Open DayFlow" title="Open DayFlow">D</a><button className="delete archive-row" disabled={archivingId===item.id} onClick={()=>setArchived(item,!showArchived)} title={showArchived?'Restore entire row':'Archive entire row'} aria-label={showArchived?'Restore entire row':'Archive entire row'}>{showArchived?'Restore':'A'}</button></div></div><Entry key={`card:${item.id}`} emphasis value={item.title} html={item.rich_text} onSave={(v,h)=>updateItem(item.id,h)} onTitleSave={title=>saveCard('kanban_items',item.id,{title})}/><div className="first-card-category"><CategoryInput value={item.category} onSave={category=>saveCard('kanban_items',item.id,{category})}/><button type="button" className="delete-row desktop-delete" disabled={Boolean(deletingId)} title="Delete entire row" aria-label="Delete entire row" onClick={()=>deleteRow(item)}>DL</button></div></div>
      {item.kanban_notes.map((note,index)=><React.Fragment key={note.id}><div className="connector"><ArrowRight size={15}/></div><div className={`cell note-cell ${note.completed?'completed':''} ${index===0?'last-entry':''}`} title={note.content} onClick={event=>{if(event.target===event.currentTarget)event.currentTarget.querySelector('.entry-preview')?.click()}}><CardMeta record={note} onComplete={v=>completeCard('kanban_notes',note.id,v)} onPrevious={event=>showAdjacentCard(event,-1)}/><Entry key={`note:${note.id}`} kind="note" value={note.content} html={note.rich_text} onSave={(v,h)=>updateNote(note.id,h)} onTitleSave={content=>saveCard('kanban_notes',note.id,{content})}/><CategoryInput value={item.category} onSave={category=>saveCard('kanban_items',item.id,{category})}/>{index<item.kanban_notes.length-1&&<button className="next-card" onClick={event=>showAdjacentCard(event,1)} title="Show next card" aria-label="Show next card"><ArrowRight size={16}/></button>}<button className="delete archive-row" disabled={archivingId===item.id} onClick={()=>setArchived(item,!showArchived)} title={showArchived?'Restore entire row':'Archive entire row'} aria-label={showArchived?'Restore entire row':'Archive entire row'}>{showArchived?'Restore':'A'}</button></div></React.Fragment>)}
      {!showArchived&&<React.Fragment key={`add-${item.id}-${item.kanban_notes.length}`}><div className="connector"><ArrowRight size={15}/></div><div className="cell add-note"><Editable voice clearOnSave placeholder="Tap to dictate or type an update…" value="" onSave={async(v,category)=>{if(category!==undefined)await saveCard('kanban_items',item.id,{category});await addNote(item.id,item.kanban_notes.length,v)}}/></div></React.Fragment>}
     </div>)}
    </div>
    {visibleItems.length===0&&<div className="empty"><MoreHorizontal/><h2>{categoryFilter!=='*'?'No matching rows.':showArchived?'No archived rows.':'Your board is ready.'}</h2><p>{categoryFilter!=='*'?'Choose another category or All categories to see more rows.':showArchived?'Archived rows appear here. Use Restore to return a row to the board.':'Add an item above, then follow its story across the row.'}</p></div>}
   </>}
  </section>
  {error&&<div className="error" onClick={()=>setError('')}>{error}</div>}
  <footer><span>{visibleItems.length} {visibleItems.length===1?'item':'items'} · v{packageInfo.version}</span><span>Click any entry to edit · Changes save automatically</span></footer>
 </main>
}
createRoot(document.getElementById('root')).render(<App/>);
