import { Capacitor } from '@capacitor/core';
import { Geolocation } from '@capacitor/geolocation';
import { useEffect, useState } from 'react'
import { Camera, MapPin, Sprout, LogOut, Plus, Bell, Leaf, Trash2, RefreshCw } from 'lucide-react'
import { Camera as CapCamera, CameraResultType, CameraSource } from '@capacitor/camera'
import { LocalNotifications } from '@capacitor/local-notifications'
import { supabase, isSupabaseConfigured } from './lib/supabase'

const emptyForm = { canteiro_nome: '', hortalica: 'Alface', fase_cultivo: 'Germinação', latitude: '', longitude: '' }
const stages = ['Preparação do solo', 'Germinação', 'Muda', 'Crescimento', 'Floração', 'Colheita']
const crops = ['Alface', 'Tomate', 'Manjericão', 'Cebolinha', 'Salsinha', 'Couve', 'Rúcula', 'Outra']

export default function App() {
  const [session, setSession] = useState(null)
  const [authMode, setAuthMode] = useState('login')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [form, setForm] = useState(emptyForm)
  const [photo, setPhoto] = useState(null)
  const [records, setRecords] = useState([])
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [configured, setConfigured] = useState(isSupabaseConfigured)

  useEffect(() => {
    if (!supabase) return
    supabase.auth.getSession().then(({ data }) => setSession(data.session))
    const { data: listener } = supabase.auth.onAuthStateChange((_event, current) => setSession(current))
    return () => listener.subscription.unsubscribe()
  }, [])

  useEffect(() => { if (session) loadRecords() }, [session])

  async function authenticate(e) {
    e.preventDefault()
    if (!supabase) return setMessage('Configure o arquivo .env com os dados do Supabase antes de entrar.')
    setBusy(true); setMessage('')
    const result = authMode === 'login'
      ? await supabase.auth.signInWithPassword({ email, password })
      : await supabase.auth.signUp({ email, password })
    setBusy(false)
    if (result.error) setMessage(result.error.message)
    else if (authMode === 'signup' && !result.data.session) setMessage('Cadastro realizado! Confira seu e-mail para confirmar a conta.')
    else setMessage('Acesso realizado com sucesso!')
  }

  async function loadRecords() {
    const { data, error } = await supabase.from('canteiros_horta').select('*').order('criado_em', { ascending: false })
    if (error) setMessage(error.message)
    else setRecords(data || [])
  }

  async function capturePhoto() {
    try {
      const result = await CapCamera.getPhoto({
        quality: 80,
        allowEditing: false,
        resultType: CameraResultType.DataUrl,
        source: CameraSource.Camera
      })
      setPhoto(result.dataUrl)
      setMessage('Foto capturada! Agora obtenha as coordenadas GPS.')
    } catch (e) {
      setMessage('Câmera cancelada ou indisponível: ' + e.message)
    }
  }

  async function getLocation() {
    try {
      let pos

      if (Capacitor.isNativePlatform()) {
        // Localização no aplicativo Android usando Capacitor
        const permission = await Geolocation.requestPermissions()

        if (permission.location !== 'granted') {
          throw new Error('Permissão de localização não concedida.')
        }

        pos = await Geolocation.getCurrentPosition({
          enableHighAccuracy: true,
          timeout: 20000
        })
      } else {
        // Localização no navegador usando a API nativa do navegador
        if (!navigator.geolocation) {
          throw new Error('Este navegador não oferece suporte à localização.')
        }

        pos = await new Promise((resolve, reject) => {
          navigator.geolocation.getCurrentPosition(
            resolve,
            reject,
            {
              enableHighAccuracy: true,
              timeout: 20000,
              maximumAge: 0
            }
          )
        })
      }

      setForm(f => ({
        ...f,
        latitude: String(pos.coords.latitude),
        longitude: String(pos.coords.longitude)
      }))

      setMessage('Localização capturada com sucesso!')

    } catch (e) {
      let mensagem = e.message

      if (e.code === 1) {
        mensagem = 'Permissão de localização negada. Autorize o acesso no navegador ou celular.'
      } else if (e.code === 2) {
        mensagem = 'Localização indisponível. Verifique se a localização está ativada no dispositivo.'
      } else if (e.code === 3) {
        mensagem = 'Tempo esgotado ao buscar localização. Tente novamente.'
      }

      setMessage('Não foi possível obter GPS: ' + mensagem)
    }
  }

  async function scheduleCareReminder() {
    try {
      const perm = await LocalNotifications.requestPermissions()
      if (perm.display !== 'granted') return setMessage('Permissão de notificação não concedida.')
      const tomorrow = new Date()
      tomorrow.setDate(tomorrow.getDate() + 1)
      tomorrow.setHours(9, 0, 0, 0)

      await LocalNotifications.schedule({
        notifications: [{
          id: Math.floor(Date.now() % 2147483000),
          title: 'HortaViva: hora de cuidar!',
          body: `Lembre-se de regar e verificar a adubação do canteiro ${form.canteiro_nome || 'da sua horta'}.`,
          schedule: { at: tomorrow }
        }]
      })

      setMessage('Notificação de rega e adubação agendada para amanhã às 9h.')
    } catch (e) {
      setMessage('Erro ao agendar notificação: ' + e.message)
    }
  }

  async function saveRecord(e) {
    e.preventDefault()
    if (!supabase || !session) return setMessage('Entre na sua conta primeiro.')
    if (!photo) return setMessage('Capture uma foto da horta antes de salvar.')
    if (!form.latitude || !form.longitude) return setMessage('Capture as coordenadas GPS antes de salvar.')

    setBusy(true)
    setMessage('')

    try {
      const blob = await (await fetch(photo)).blob()
      const path = `${session.user.id}/${Date.now()}.jpg`

      const upload = await supabase.storage.from('horta-evolucao').upload(path, blob, {
        contentType: 'image/jpeg',
        upsert: false
      })

      if (upload.error) throw upload.error

      const { data: publicData } = supabase.storage.from('horta-evolucao').getPublicUrl(path)

      const insert = await supabase.from('canteiros_horta').insert({
        user_id: session.user.id,
        ...form,
        latitude: Number(form.latitude),
        longitude: Number(form.longitude),
        foto_url: publicData.publicUrl
      })

      if (insert.error) throw insert.error

      setForm(emptyForm)
      setPhoto(null)
      await loadRecords()
      setMessage('Registro salvo no Supabase!')

    } catch (e) {
      setMessage('Falha ao salvar: ' + e.message)
    } finally {
      setBusy(false)
    }
  }

  async function deleteRecord(item) {
    if (!confirm('Excluir este registro?')) return

    const path = item.foto_url.split('/horta-evolucao/')[1]

    const storageResult = path
      ? await supabase.storage.from('horta-evolucao').remove([decodeURIComponent(path)])
      : { error: null }

    const result = await supabase.from('canteiros_horta').delete().eq('id', item.id)

    if (result.error) {
      setMessage(result.error.message)
    } else {
      setRecords(r => r.filter(x => x.id !== item.id))
      setMessage(storageResult.error
        ? 'Registro excluído, mas não foi possível apagar a foto.'
        : 'Registro e foto excluídos.')
    }
  }

  if (!session) return <main className="auth-wrap"><section className="auth-card">
    <div className="brand-mark"><Sprout size={32}/></div>
    <p className="eyebrow">HORTA ESCOLAR • CULTIVO CONSCIENTE</p>
    <h1>HortaViva <span>Escola</span></h1>
    <p className="muted">Acompanhe cada etapa do crescimento e aprenda cuidando da natureza.</p>
    {!configured && <div className="notice">Para ativar o login, copie <b>.env.example</b> para <b>.env</b> e preencha as credenciais do Supabase.</div>}
    <form onSubmit={authenticate} className="stack">
      <label>E-mail<input type="email" value={email} onChange={e=>setEmail(e.target.value)} required placeholder="voce@escola.com"/></label>
      <label>Senha<input type="password" value={password} onChange={e=>setPassword(e.target.value)} required minLength={6} placeholder="Mínimo de 6 caracteres"/></label>
      <button className="primary" disabled={busy}>{busy ? 'Aguarde...' : authMode === 'login' ? 'Entrar na minha horta' : 'Criar minha conta'}</button>
    </form>
    <button className="text-btn" onClick={()=>{setAuthMode(authMode==='login'?'signup':'login');setMessage('')}}>{authMode==='login'?'Ainda não tem conta? Cadastre-se':'Já tem conta? Faça login'}</button>
    {message && <p className="feedback">{message}</p>}
  </section></main>

  return <main className="app-shell">
    <header className="topbar"><div className="brand"><span className="brand-mark small"><Sprout/></span><div><b>HortaViva Escola</b><small>Diário de cultivo</small></div></div><button className="icon-btn" onClick={()=>supabase.auth.signOut()} title="Sair"><LogOut size={19}/></button></header>
    <section className="welcome"><div><p className="eyebrow">CULTIVAR • OBSERVAR • APRENDER</p><h1>Uma horta, muitas <em>descobertas.</em></h1><p>Registre o crescimento de suas hortaliças com fotos e localização.</p></div><div className="hero-leaf"><Leaf size={66}/></div></section>
    <div className="content-grid">
      <section className="panel"><div className="panel-title"><div><span className="step">01</span><h2>Novo registro</h2></div><span className="tag">Diário de cultivo</span></div>
        <form onSubmit={saveRecord} className="stack">
          <label>Nome do canteiro<input value={form.canteiro_nome} onChange={e=>setForm({...form,canteiro_nome:e.target.value})} required placeholder="Ex.: Canteiro do 4º ano"/></label>
          <div className="two-cols"><label>Hortaliça<select value={form.hortalica} onChange={e=>setForm({...form,hortalica:e.target.value})}>{crops.map(x=><option key={x}>{x}</option>)}</select></label><label>Fase do cultivo<select value={form.fase_cultivo} onChange={e=>setForm({...form,fase_cultivo:e.target.value})}>{stages.map(x=><option key={x}>{x}</option>)}</select></label></div>
          <div className="capture-row"><button type="button" className="soft-btn" onClick={capturePhoto}><Camera size={18}/> Capturar foto</button><button type="button" className="soft-btn" onClick={getLocation}><MapPin size={18}/> Obter GPS</button></div>
          {photo && <div className="photo-preview"><img src={photo} alt="Foto capturada da horta"/><button type="button" className="text-btn" onClick={()=>setPhoto(null)}>Remover foto</button></div>}
          <div className="gps-box"><MapPin size={17}/><div><b>Coordenadas GPS</b><small>{form.latitude && form.longitude ? `${form.latitude}, ${form.longitude}` : 'Aguardando localização do dispositivo'}</small></div></div>
          <button className="primary" disabled={busy}><Plus size={18}/>{busy?'Salvando registro...':'Salvar registro da horta'}</button>
          <button type="button" className="soft-btn reminder" onClick={scheduleCareReminder}><Bell size={17}/> Agendar lembrete de rega e adubação para amanhã</button>
        </form>
        {message && <p className="feedback">{message}</p>}
      </section>
      <section className="panel records-panel"><div className="panel-title"><div><span className="step">02</span><h2>Minha evolução</h2></div><button className="icon-btn" onClick={loadRecords} title="Atualizar"><RefreshCw size={17}/></button></div>
        {records.length===0 ? <div className="empty"><div className="empty-icon"><Sprout size={30}/></div><b>Seu diário está começando</b><p>Os registros salvos aparecerão aqui com foto, etapa e localização.</p></div> : <div className="record-list">{records.map(item=><article className="record" key={item.id}><img src={item.foto_url} alt={`Foto do canteiro ${item.canteiro_nome}`}/><div className="record-info"><span className="tag">{item.fase_cultivo}</span><h3>{item.canteiro_nome}</h3><p>{item.hortalica}</p><small><MapPin size={12}/> {Number(item.latitude).toFixed(5)}, {Number(item.longitude).toFixed(5)}</small><small>{new Date(item.criado_em).toLocaleDateString('pt-BR')}</small></div><button className="delete-btn" onClick={()=>deleteRecord(item)} title="Excluir"><Trash2 size={16}/></button></article>)}</div>}
      </section>
    </div>
    <footer>HortaViva Escola <span>• Aprender com a natureza</span></footer>
  </main>
}