import { useState } from 'react'
import { api, errorText, USERNAME_RE } from '../api'
import { Avatar, Icon } from './ui'

const INTO = { w: 'Women', m: 'Men', all: 'Everyone' }

export default function Profile({ state, dispatch, go, notify }) {
  const { user, status } = state
  const [nameEdit, setNameEdit] = useState(null)
  const [deleting, setDeleting] = useState(false)

  const saveUsername = async () => {
    try {
      await api.setUsername(user, nameEdit)
      dispatch({ type: 'set-username', username: nameEdit })
      setNameEdit(null)
      notify({ icon: '✅', text: 'Username updated. Share your new link, the old one stops working.' })
    } catch (e) {
      notify({ icon: '⚠️', text: errorText(e) })
    }
  }

  const remove = async () => {
    if (!confirm('Delete your account? Your profile, photos and every review are removed from our server. This can\'t be undone.')) return
    setDeleting(true)
    try {
      if (user?.secret) await api.deleteAccount(user)
      dispatch({ type: 'reset-all' })
      go('home')
    } catch (e) {
      notify({ icon: '⚠️', text: errorText(e) })
      setDeleting(false)
    }
  }

  return (
    <div className="me scroll">
      <div className="me-hero">
        <Avatar self src={state.mine?.photos?.[0]?.src} seed={user?.name || 'you'} grad={['#FF3D68', '#FF8A3D']} size={96} ring />
        <h2>{user?.name}, {user?.age}</h2>
        {user?.username && <span className="level-badge">@{user.username}</span>}
      </div>

      <div className="me-stats">
        <div><b>{status?.given ?? 0}</b><span>Reviews given</span></div>
        <button onClick={() => go('results')}><b>{state.reviews.length}</b><span>Reviews of you ›</span></button>
        <div><b>🎟️ {status?.credits ?? '…'}</b><span>Stranger reviews still coming</span></div>
        <button onClick={() => go('review')}><b>Review</b><span>Earn more ›</span></button>
      </div>

      <div className="level-card">
        <p className="small"><b>How it works:</b> every stranger's profile you review earns you one review of your own. You start with 3.</p>
        <p className="muted small">You review, and are reviewed by: <b>{INTO[user?.showMe] || 'Everyone'}</b>.</p>
      </div>

      <div className="me-user">
        {nameEdit == null ? (
          <>
            <span>Your link: <b>@{user?.username || '…'}</b></span>
            {user?.secret && <button className="btn btn-text btn-sm" onClick={() => setNameEdit(user.username)}>Change</button>}
          </>
        ) : (
          <div className="ml-user-edit">
            <span>@</span>
            <input value={nameEdit} onChange={(e) => setNameEdit(e.target.value.toLowerCase().slice(0, 20))} />
            <button className="btn btn-sm btn-dark" disabled={!USERNAME_RE.test(nameEdit)} onClick={saveUsername}>Save</button>
          </div>
        )}
      </div>

      <div className="privacy">
        <Icon name="shield" size={18} />
        <span>Strangers only see your first name, age and the profile you send out. Your app stats stay on this device. There's no password: your account lives on this device.</span>
      </div>

      <div className="me-footer">
        <button className="btn btn-text btn-block danger" onClick={remove} disabled={deleting}>
          {deleting ? <span className="spinner dark" /> : 'Delete my account and data'}
        </button>
      </div>
    </div>
  )
}
