import React, { useCallback, useEffect, useState } from 'react';
import { supabase } from './supabase';

const ok = ({ data, error }) => { if (error) throw error; return data; };
const run = async (fn) => { try { await fn(); } catch (e) { alert(e.message); } };
const name = (p) => p?.username || 'user';

async function upload(uid, file) {
  if (file.size > 50 * 1024 * 1024) throw new Error('File must be under 50 MB.');
  const path = `${uid}/${Date.now()}.${file.name.split('.').pop()}`;
  ok(await supabase.storage.from('media').upload(path, file));
  return { path, url: supabase.storage.from('media').getPublicUrl(path).data.publicUrl };
}

const Avatar = ({ p }) => p?.avatar_url
  ? <img className="av" src={p.avatar_url} alt="" />
  : <span className="av">{name(p)[0].toUpperCase()}</span>;

const Media = ({ m }) => m.is_video
  ? <video src={m.url} controls playsInline loop preload="metadata" />
  : <img src={m.url} alt={m.caption || ''} />;

function Card({ m, me, reload, open }) {
  const [text, setText] = useState('');
  const liked = m.social_likes.some(l => l.user_id === me);
  const like = () => run(async () => {
    const t = supabase.from('social_likes');
    ok(await (liked ? t.delete().match({ post_id: m.id, user_id: me }) : t.insert({ post_id: m.id })));
    await reload();
  });
  const comment = (e) => { e.preventDefault(); if (text.trim()) run(async () => {
    ok(await supabase.from('social_comments').insert({ post_id: m.id, body: text.trim() }));
    setText(''); await reload();
  }); };
  const remove = () => confirm('Delete this?') && run(async () => {
    ok(await supabase.from('social_media').delete().eq('id', m.id));
    await supabase.storage.from('media').remove([m.path]);
    await reload();
  });
  return <article className="card">
    <header><button onClick={() => open(m.user_id)}><Avatar p={m.profiles} /> <b>{name(m.profiles)}</b></button>
      {m.user_id === me && <button onClick={remove}>Delete</button>}</header>
    <Media m={m} />
    <div className="body">
      <button onClick={like}>{liked ? '❤️' : '🤍'} {m.social_likes.length}</button>
      {m.caption && <p><b>{name(m.profiles)}</b> {m.caption}</p>}
      {m.social_comments.map(c => <p key={c.id}><b>{name(c.profiles)}</b> {c.body}</p>)}
      <form onSubmit={comment}><input value={text} onChange={e => setText(e.target.value)} placeholder="Add a comment" /><button>Post</button></form>
    </div>
  </article>;
}

function Auth() {
  const [signup, setSignup] = useState(false);
  const [busy, setBusy] = useState(false);
  const submit = (e) => {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.target));
    setBusy(true);
    run(async () => {
      if (!signup) return ok(await supabase.auth.signInWithPassword({ email: f.email, password: f.password }));
      const data = ok(await supabase.auth.signUp({ email: f.email, password: f.password, options: {
        emailRedirectTo: window.location.origin + import.meta.env.BASE_URL,
        data: { username: f.username.toLowerCase(), display_name: f.username } } }));
      if (!data.session) alert('Check your email to confirm your account.');
    }).finally(() => setBusy(false));
  };
  return <form className="auth" onSubmit={submit}>
    <h1>LIVE PULSE</h1>
    {signup && <input name="username" placeholder="Username" pattern="[A-Za-z0-9_]{3,24}" title="3–24 letters, numbers or _" required />}
    <input name="email" type="email" placeholder="Email" required />
    <input name="password" type="password" placeholder="Password" minLength={signup ? 8 : undefined} required />
    <button className="primary" disabled={busy}>{signup ? 'Create account' : 'Log in'}</button>
    <button type="button" onClick={() => setSignup(!signup)}>{signup ? 'I already have an account' : 'Create a new account'}</button>
  </form>;
}

function Social({ me }) {
  const [tab, setTab] = useState('home');
  const [media, setMedia] = useState([]);
  const [people, setPeople] = useState([]);
  const [follows, setFollows] = useState([]);
  const [viewId, setViewId] = useState(me);
  const [chat, setChat] = useState(null);
  const [msgs, setMsgs] = useState([]);
  const [story, setStory] = useState(null);
  const [q, setQ] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => run(async () => {
    setMedia(ok(await supabase.from('social_media')
      .select('*, profiles!social_media_user_id_fkey(*), social_likes(user_id), social_comments(id,body,profiles(username))')
      .order('created_at', { ascending: false }).limit(100)));
    setPeople(ok(await supabase.from('profiles').select('*').limit(500)));
    setFollows(ok(await supabase.from('social_follows').select('*')));
  }), []);
  useEffect(() => { load(); }, [load, tab]);

  useEffect(() => {
    if (!chat) return;
    let live = true;
    const get = async () => {
      const { data } = await supabase.from('social_messages').select('*')
        .or(`and(sender_id.eq.${me},recipient_id.eq.${chat.id}),and(sender_id.eq.${chat.id},recipient_id.eq.${me})`)
        .order('created_at');
      if (live && data) setMsgs(data);
    };
    setMsgs([]); get();
    const t = setInterval(get, 4000);
    return () => { live = false; clearInterval(t); };
  }, [chat, me]);

  const open = (id) => { setViewId(id); setTab('profile'); };
  const user = people.find(p => p.id === viewId);
  const following = follows.some(f => f.follower_id === me && f.following_id === viewId);
  const card = (m) => <Card key={m.id} m={m} me={me} reload={load} open={open} />;

  const create = (e) => {
    e.preventDefault();
    const form = e.target, file = form.file.files[0], kind = form.kind.value;
    const video = file.type.startsWith('video/');
    if (kind === 'reel' && !video) return alert('A reel needs a video.');
    setBusy(true);
    run(async () => {
      const saved = await upload(me, file);
      ok(await supabase.from('social_media').insert({ ...saved, kind, is_video: video, caption: form.caption.value.trim() }));
      setTab(kind === 'reel' ? 'reels' : 'home');
    }).finally(() => setBusy(false));
  };
  const saveProfile = (e) => {
    e.preventDefault();
    const f = e.target;
    run(async () => {
      const change = { display_name: f.display.value, bio: f.bio.value };
      if (f.photo.files[0]) change.avatar_url = (await upload(me, f.photo.files[0])).url;
      ok(await supabase.from('profiles').update(change).eq('id', me));
      await load(); alert('Profile saved.');
    });
  };
  const follow = () => run(async () => {
    const t = supabase.from('social_follows');
    ok(await (following ? t.delete().match({ follower_id: me, following_id: viewId }) : t.insert({ following_id: viewId })));
    await load();
  });
  const send = (e) => {
    e.preventDefault();
    const input = e.target.msg, body = input.value.trim();
    if (body) run(async () => {
      const [m] = ok(await supabase.from('social_messages').insert({ recipient_id: chat.id, body }).select());
      setMsgs(x => [...x, m]); input.value = '';
    });
  };
  const list = (pick) => people.filter(p => p.id !== me && name(p).toLowerCase().includes(q.toLowerCase()))
    .map(p => <button className="person" key={p.id} onClick={() => pick(p)}><Avatar p={p} /> {name(p)}</button>);
  const search = <input value={q} onChange={e => setQ(e.target.value)} placeholder="Search people" />;

  return <div className="app">
    <header className="top"><b>LIVE PULSE</b><button onClick={() => supabase.auth.signOut()}>Log out</button></header>
    <main>
      {tab === 'home' && <>
        <div className="stories">{media.filter(m => m.kind === 'story').map(m =>
          <button key={m.id} onClick={() => setStory(m)}><span className="ring"><Avatar p={m.profiles} /></span><small>{name(m.profiles)}</small></button>)}</div>
        {media.filter(m => m.kind === 'post').map(card)}
        {!media.some(m => m.kind === 'post') && <p>No posts yet. Tap ➕ to share the first one.</p>}
      </>}
      {tab === 'reels' && <div className="reels">{media.filter(m => m.kind === 'reel').map(card)}</div>}
      {tab === 'search' && <>{search}{list(p => open(p.id))}</>}
      {tab === 'create' && <form className="stack" onSubmit={create}>
        <h2>New upload</h2>
        <select name="kind"><option value="post">Post</option><option value="reel">Reel</option><option value="story">Story (24 hours)</option></select>
        <input name="file" type="file" accept="image/*,video/*" required />
        <textarea name="caption" placeholder="Write a caption" maxLength="500" />
        <button className="primary" disabled={busy}>{busy ? 'Uploading…' : 'Share'}</button>
      </form>}
      {tab === 'chat' && (!chat ? <>{search}{list(setChat)}</> : <>
        <button onClick={() => setChat(null)}>← Back</button> <b>{name(chat)}</b>
        <div className="msgs">{msgs.map(m => <p key={m.id} className={m.sender_id === me ? 'mine' : ''}>{m.body}</p>)}</div>
        <form onSubmit={send}><input name="msg" placeholder="Message" /><button>Send</button></form>
      </>)}
      {tab === 'profile' && user && <>
        <div className="profile"><Avatar p={user} /><h2>{name(user)}</h2><p>{user.display_name}<br />{user.bio}</p>
          <p><b>{media.filter(m => m.user_id === viewId && m.kind !== 'story').length}</b> posts · <b>{follows.filter(f => f.following_id === viewId).length}</b> followers · <b>{follows.filter(f => f.follower_id === viewId).length}</b> following</p>
          {viewId !== me && <><button className="primary" onClick={follow}>{following ? 'Unfollow' : 'Follow'}</button> <button onClick={() => { setChat(user); setTab('chat'); }}>Message</button></>}
        </div>
        {viewId === me && <details><summary>Edit profile</summary><form className="stack" onSubmit={saveProfile}>
          <input name="display" defaultValue={user.display_name || ''} placeholder="Name" />
          <textarea name="bio" defaultValue={user.bio || ''} placeholder="Bio" />
          <label>Profile photo <input name="photo" type="file" accept="image/*" /></label>
          <button className="primary">Save profile</button></form></details>}
        {media.filter(m => m.user_id === viewId && m.kind !== 'story').map(card)}
      </>}
    </main>
    {story && <div className="viewer" onClick={() => setStory(null)}><button>✕ Close</button><div onClick={e => e.stopPropagation()}><Media m={story} /><p>{story.caption}</p></div></div>}
    <nav>{[['home','🏠'],['search','🔍'],['create','➕'],['reels','🎬'],['chat','✉️'],['profile','👤']].map(([t, icon]) =>
      <button key={t} aria-label={t} className={tab === t ? 'on' : ''} onClick={() => { if (t === 'profile') setViewId(me); setTab(t); }}>{icon}</button>)}</nav>
  </div>;
}

export default function App() {
  const [session, setSession] = useState(null);
  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, []);
  return session ? <Social key={session.user.id} me={session.user.id} /> : <Auth />;
}
