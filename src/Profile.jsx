import { useRef, useState } from 'react'
import { supabase } from './supabaseClient'
import { useHouse } from './house'
import Avatar from './Avatar'
import Icon from './Icons'

// crop the middle square of a photo and shrink it to 256x256 so it loads fast
async function squareJpeg(file, size = 256) {
  let img
  try {
    img = await createImageBitmap(file)
  } catch {
    img = await new Promise((resolve, reject) => {
      const el = new Image()
      el.onload = () => resolve(el)
      el.onerror = reject
      el.src = URL.createObjectURL(file)
    })
  }
  const w = img.width, h = img.height, s = Math.min(w, h)
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  canvas.getContext('2d').drawImage(img, (w - s) / 2, (h - s) / 2, s, s, 0, 0, size, size)
  return new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.85))
}

// the storage path inside a public photo link
function pathFromUrl(url) {
  const marker = '/object/public/avatars/'
  return url && url.includes(marker) ? decodeURIComponent(url.split(marker)[1]) : null
}

export default function Profile() {
  const { member, me, reloadMembers } = useHouse()
  const fileInput = useRef(null)
  const [name, setName] = useState(me.display_name ?? '')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')

  function flash(t) {
    setMessage(t)
    setTimeout(() => setMessage(''), 2500)
  }

  async function uploadPhoto(file) {
    if (!file) return
    setBusy(true)
    try {
      const blob = await squareJpeg(file)
      const path = `${member.id}/${Date.now()}.jpg`
      const { error: upErr } = await supabase.storage.from('avatars').upload(path, blob, { contentType: 'image/jpeg' })
      if (upErr) throw upErr
      const { data } = supabase.storage.from('avatars').getPublicUrl(path)
      const old = pathFromUrl(me.avatar_url)
      const { error } = await supabase.from('members').update({ avatar_url: data.publicUrl }).eq('id', member.id)
      if (error) throw error
      if (old) await supabase.storage.from('avatars').remove([old]) // tidy up the previous photo
      flash('photo updated ✓')
      reloadMembers()
    } catch {
      flash("couldn't upload that photo, try another")
    }
    setBusy(false)
    if (fileInput.current) fileInput.current.value = ''
  }

  async function removePhoto() {
    setBusy(true)
    const old = pathFromUrl(me.avatar_url)
    await supabase.from('members').update({ avatar_url: null }).eq('id', member.id)
    if (old) await supabase.storage.from('avatars').remove([old])
    flash('photo removed')
    reloadMembers()
    setBusy(false)
  }

  async function saveName(e) {
    e.preventDefault()
    if (!name.trim()) return
    const { error } = await supabase.from('members').update({ display_name: name.trim() }).eq('id', member.id)
    flash(error ? "didn't save, try again" : 'name updated ✓')
    reloadMembers()
  }

  return (
    <section>
      <div className="section-head" style={{ marginTop: 8 }}><h2>you</h2></div>
      <div className="card stack-lg">
        <div className="row" style={{ gap: 16 }}>
          <button className="avatar-edit" onClick={() => fileInput.current?.click()} disabled={busy} aria-label="change photo">
            <Avatar person={me} size={72} />
            <span className="avatar-edit-badge"><Icon name="camera" size={15} /></span>
          </button>
          <div className="stack grow" style={{ gap: 6 }}>
            <button className="btn btn-soft btn-square" style={{ height: 40 }} onClick={() => fileInput.current?.click()} disabled={busy}>
              {busy ? 'uploading…' : me.avatar_url ? 'change photo' : 'add a photo'}
            </button>
            {me.avatar_url && (
              <button className="link-btn small" style={{ color: 'var(--muted)', alignSelf: 'flex-start' }} onClick={removePhoto} disabled={busy}>
                remove photo
              </button>
            )}
          </div>
          <input ref={fileInput} type="file" accept="image/*" hidden onChange={(e) => uploadPhoto(e.target.files?.[0])} />
        </div>

        <form onSubmit={saveName} className="field">
          your name
          <div className="row" style={{ gap: 8 }}>
            <input className="input grow" value={name} onChange={(e) => setName(e.target.value)} required />
            {name.trim() && name.trim() !== me.display_name && (
              <button type="submit" className="btn btn-dark" style={{ height: 48, borderRadius: 14 }}>save</button>
            )}
          </div>
        </form>
      </div>

      {message && <div className="toast" role="status">{message}</div>}
    </section>
  )
}
