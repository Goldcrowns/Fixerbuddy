"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import { ArrowUp, Bot, Check, ChevronDown, Home, Menu, MessageCircle, MoreHorizontal, Paperclip, Plus, QrCode, Search, ShieldCheck, Sparkles, Wrench, X, Zap, Mic, AlertCircle } from "lucide-react"

type Mode = "chat" | "agent"
type Message = { id:string; role:"user"|"assistant"; content:string; ts:number; steps?:string[] }
const STARTERS = [
  { icon:Wrench, title:"Musluk su kaçırıyor", hint:"Tesisat • Adım adım çözüm" },
  { icon:Sparkles, title:"Duvara raf nasıl monte edilir?", hint:"Matkap, dübel ve ölçüm" },
  { icon:Home, title:"Çamaşır makinesi çalışmıyor", hint:"Beyaz eşya • Arıza tespiti" },
  { icon:Zap, title:"Prizden ses geliyor", hint:"Elektrik • Güvenlik kontrolü" },
]
const HISTORY = ["Musluk contası değişimi","Matkap ucu seçimi","Sigorta neden atıyor?"]
const uid = () => `${Date.now()}-${Math.random().toString(36).slice(2,7)}`

function Sidebar({open,onClose,onNew,onHistory}:{open:boolean;onClose:()=>void;onNew:()=>void;onHistory:(s:string)=>void}) {
  const [query,setQuery]=useState("")
  const items=HISTORY.filter(x=>x.toLowerCase().includes(query.toLowerCase()))
  return <>
    {open && <button className="sidebar-scrim" onClick={onClose} aria-label="Menüyü kapat"/>}
    <aside className={`sidebar ${open?"sidebar-open":""}`}>
      <div className="brand-row"><div className="brand-mark"><Wrench size={19}/></div><div className="brand-name">fixbuddy<span>USTA YANINDA</span></div><button className="icon-button sidebar-close" onClick={onClose}><X size={18}/></button></div>
      <button className="new-chat-button" onClick={onNew}><Plus size={17}/> Yeni sohbet <span>⌘ K</span></button>
      <div className="side-label">ÇALIŞMA ALANI</div>
      <button className="side-link active"><MessageCircle size={16}/> Sohbet <i/></button>
      <button className="side-link"><Bot size={16}/> Ajan modu</button>
      <button className="side-link"><QrCode size={16}/> QR araçları</button>
      <div className="history-head"><span className="side-label">SON GÖRÜŞMELER</span><MoreHorizontal size={16}/></div>
      <div className="history-search"><Search size={14}/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Geçmişte ara..."/></div>
      <div className="history-list">{items.map(x=><button key={x} className="history-item" onClick={()=>{onHistory(x);onClose()}}>{x}<small>Örnek görüşme</small></button>)}</div>
      <div className="sidebar-bottom"><div className="pro-card"><Sparkles size={17}/><div><b>FixBuddy her zaman yanında</b><small>İşlerini daha kolay hallet.</small></div></div><div className="profile-row"><div className="avatar">F</div><div><b>Misafir kullanıcı</b><small>Ücretsiz hesap</small></div></div></div>
    </aside>
  </>
}

function CameraScanner({onClose,onDetect}:{onClose:()=>void;onDetect:(v:string)=>void}) {
  const video=useRef<HTMLVideoElement>(null)
  const [error,setError]=useState("")
  useEffect(()=>{
    let stream:MediaStream|undefined, raf=0, stopped=false
    const start=async()=>{
      try {
        if(!navigator.mediaDevices?.getUserMedia) throw new Error()
        stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:"environment"}},audio:false})
        if(stopped){stream.getTracks().forEach(t=>t.stop());return}
        if(video.current){video.current.srcObject=stream;await video.current.play()}
        if(!("BarcodeDetector" in window)){setError("Kamera açıldı ancak bu tarayıcı otomatik QR taramayı desteklemiyor.");return}
        const detector=new (window as any).BarcodeDetector({formats:["qr_code"]})
        const scan=async()=>{
          if(stopped||!video.current)return
          try { const codes=await detector.detect(video.current); if(codes?.[0]?.rawValue){onDetect(codes[0].rawValue);return} } catch {}
          raf=requestAnimationFrame(scan)
        }
        raf=requestAnimationFrame(scan)
      } catch {setError("Kamera açılamadı. Tarayıcı izinlerini kontrol et.")}
    }
    void start()
    return ()=>{stopped=true;cancelAnimationFrame(raf);stream?.getTracks().forEach(t=>t.stop())}
  },[onDetect])
  return <div className="modal-backdrop" onClick={onClose}><section className="scanner-modal" onClick={e=>e.stopPropagation()}><header className="modal-head"><div><small>FIXBUDDY TOOLS</small><h2><QrCode size={18}/> QR kodu tara</h2></div><button className="icon-button" onClick={onClose}><X/></button></header><div className="camera-frame"><video ref={video} autoPlay playsInline muted/>{!error&&<div className="scan-frame"/>}{error&&<div className="camera-error"><AlertCircle/>{error}</div>}</div><p>Kamera görüntüsü cihazında işlenir.</p></section></div>
}

function ChatMessage({message}:{message:Message}) {
  const mine=message.role==="user"
  return <article className={`message-row ${mine?"message-user":""}`}>
    {!mine&&<div className="message-avatar assistant-avatar"><Wrench size={15}/></div>}
    <div className="message-content"><div className="message-author">{mine?"Sen":"FixBuddy"} <span>{new Date(message.ts).toLocaleTimeString("tr-TR",{hour:"2-digit",minute:"2-digit"})}</span></div>
      <div className={`message-bubble ${mine?"user-bubble":"assistant-bubble"}`}><p>{message.content}</p>
        {message.steps&&<div className="agent-steps"><b><ShieldCheck size={15}/> Uygulama planı</b>{message.steps.map((s,i)=><div className="agent-step" key={s}><i>{i+1}</i>{s}</div>)}</div>}
      </div>
    </div>
    {mine&&<div className="message-avatar user-avatar">S</div>}
  </article>
}

export default function FixBuddyApp() {
  const [sidebar,setSidebar]=useState(false),[mode,setMode]=useState<Mode>("chat"),[input,setInput]=useState("")
  const [messages,setMessages]=useState<Message[]>([]),[busy,setBusy]=useState(false),[scanner,setScanner]=useState(false),[tools,setTools]=useState(false),[toast,setToast]=useState("")
  const textarea=useRef<HTMLTextAreaElement>(null),end=useRef<HTMLDivElement>(null),toastTimer=useRef<ReturnType<typeof setTimeout>|null>(null)
  const notify=useCallback((s:string)=>{setToast(s);if(toastTimer.current)clearTimeout(toastTimer.current);toastTimer.current=setTimeout(()=>setToast(""),2400)},[])
  useEffect(()=>{end.current?.scrollIntoView({behavior:"smooth",block:"end"})},[messages,busy])
  useEffect(()=>()=>{if(toastTimer.current)clearTimeout(toastTimer.current)},[])
  const onDetect=useCallback((v:string)=>{setScanner(false);setInput(x=>`${x}${x?"\n":""}${v}`);notify("QR içeriği metin alanına eklendi.")},[notify])
  const send=()=>{
    const value=input.trim();if(!value||busy)return
    const selected=mode
    setMessages(m=>[...m,{id:uid(),role:"user",content:value,ts:Date.now()}]);setInput("");setBusy(true)
    // Demo yanıtı: gerçek model bağlantısı için bu alanı API route'una bağla.
    window.setTimeout(()=>{
      const response:Message=selected==="agent"
        ? {id:uid(),role:"assistant",content:"Görevini aldım. Ajan modu işi planlı adımlara ayırmak için tasarlandı. Bu yanıt şu an örnektir; gerçek teşhis için AI API bağlantısı gerekir.",ts:Date.now(),steps:["Sorunu ve belirtileri netleştir","Gerekli araç ve malzemeleri belirle","Güvenli kontrol adımlarını sırala","Sonucu kontrol et; risk varsa uzman desteği al"]}
        : {id:uid(),role:"assistant",content:"Mesajını aldım. Sana doğru yardımcı olabilmem için sorunun ne zaman başladığını ve hangi belirtileri gördüğünü anlatabilirsin. İstersen fotoğraf da paylaşabilirsin. Bu yanıt şu an demo modundadır; gerçek FixBuddy yanıtları için AI API bağlantısı gereklidir.",ts:Date.now()}
      setMessages(m=>[...m,response]);setBusy(false)
    },850)
  }
  const newChat=()=>{setMessages([]);setInput("");setMode("chat");setSidebar(false);textarea.current?.focus()}
  const history=(s:string)=>setMessages([{id:uid(),role:"user",content:s,ts:Date.now()-30000},{id:uid(),role:"assistant",content:"Bu geçmiş görüşme şu an örnek arayüz verisidir. Kalıcı geçmiş için veritabanı bağlantısı eklemeliyiz.",ts:Date.now()}])
  return <div className="app-shell">
    <Sidebar open={sidebar} onClose={()=>setSidebar(false)} onNew={newChat} onHistory={history}/>
    <main className="main-panel">
      <header className="topbar"><div className="topbar-left"><button className="icon-button mobile-menu" onClick={()=>setSidebar(true)}><Menu size={19}/></button><div className="breadcrumb"><span>Çalışma alanı</span><ChevronDown size={13}/><b>Yeni sohbet</b></div></div><div className="status-pill"><i/> Sistem hazır</div></header>
      <section className="conversation">
        {messages.length===0?<div className="welcome"><div className="welcome-icon"><Wrench size={25}/></div><div className="welcome-kicker"><Sparkles size={13}/> AKILLI TAMİR ASİSTANI</div><h1>Merhaba, bugün neyi<br/><span>birlikte çözüyoruz?</span></h1><p>Evdeki tamir, bakım ve montaj işlerinde doğru adımları bulmana yardımcı olayım.</p><div className="starter-grid">{STARTERS.map(({icon:Icon,title,hint})=><button key={title} className="starter-card" onClick={()=>{setInput(title);textarea.current?.focus()}}><div className="starter-icon"><Icon size={17}/></div><div><b>{title}</b><small>{hint}</small></div><span className="starter-arrow">↗</span></button>)}</div><div className="welcome-note"><ShieldCheck size={14}/> Güvenlik önceliğimiz. Riskli işlerde profesyonel destek öneririz.</div></div>
        :<div className="message-list">{messages.map(m=><ChatMessage key={m.id} message={m}/>)}{busy&&<div className="typing-row"><div className="message-avatar assistant-avatar"><Wrench size={15}/></div><div className="typing-bubble"><i/><i/><i/><small>FixBuddy düşünüyor...</small></div></div>}<div ref={end}/></div>}
      </section>
      <footer className="composer-wrap"><div className="composer">
        <div className="composer-top"><div className="mode-switch" role="tablist" aria-label="Yanıt modu"><button role="tab" aria-selected={mode==="chat"} className={mode==="chat"?"mode-active":""} onClick={()=>setMode("chat")}><MessageCircle size={15}/> Sohbet</button><button role="tab" aria-selected={mode==="agent"} className={mode==="agent"?"mode-active agent-active":""} onClick={()=>setMode("agent")}><Bot size={15}/> Ajan <em>BETA</em></button></div><span className="composer-hint">{mode==="agent"?"Görevleri planla ve adımlara böl":"Doğal bir sohbet başlat"}</span></div>
        {mode==="agent"&&<div className="agent-banner"><Bot size={17}/><div><b>Ajan modu açık</b><small>Bir hedef ver; FixBuddy işi aşamalara ayırsın.</small></div></div>}
        <textarea ref={textarea} value={input} onChange={e=>setInput(e.target.value)} onKeyDown={e=>{if(e.key==="Enter"&&!e.shiftKey){e.preventDefault();send()}}} placeholder={mode==="agent"?"FixBuddy'ye bir görev ver...":"Bir sorun anlat, birlikte çözelim..."} rows={1} aria-label="Mesajını yaz"/>
        <div className="composer-bottom"><div className="composer-tools"><div className="tool-wrap"><button className="tool-button" onClick={()=>setTools(v=>!v)} aria-label="Araçlar"><Plus size={18}/></button>{tools&&<div className="tools-popover"><button onClick={()=>{setScanner(true);setTools(false)}}><QrCode size={15}/> QR kod tara</button><button onClick={()=>{notify("Dosya ekleme yakında.");setTools(false)}}><Paperclip size={15}/> Dosya ekle <small>Yakında</small></button></div>}</div><button className="tool-button" onClick={()=>notify("Sesli giriş yakında eklenecek.")} aria-label="Sesli giriş"><Mic size={17}/></button><span className="tool-divider"/><span className="privacy-label"><ShieldCheck size={13}/> Güvenli yardım</span></div><button className="send-button" onClick={send} disabled={!input.trim()||busy} aria-label="Gönder"><ArrowUp size={18}/></button></div>
      </div><p className="disclaimer">FixBuddy genel bilgilendirme sunar. Elektrik, gaz ve yapısal risklerde uzman desteği al.</p></footer>
    </main>
    {scanner&&<CameraScanner onClose={()=>setScanner(false)} onDetect={onDetect}/>}
    {toast&&<div className="toast"><Check size={15}/>{toast}</div>}
  </div>
}
