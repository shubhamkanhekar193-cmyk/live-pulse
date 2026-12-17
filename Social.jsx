import React, { useCallback, useEffect, useRef, useState } from 'react';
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

function timeAgo(d) {
  const m = Math.max(1, Math.round((Date.now() - new Date(d)) / 60000));
  if (m < 60) return `${m} minute${m > 1 ? 's' : ''} ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} hour${h > 1 ? 's' : ''} ago`;
  const days = Math.round(h / 24);
  return `${days} day${days > 1 ? 's' : ''} ago`;
}

function Media({ m }) {
  const box = useRef(null);
  const vid = useRef(null);
  const [muted, setMuted] = useState(true);
  useEffect(() => {
    if (!m.is_video || !box.current) return undefined;
    const io = new IntersectionObserver(([e]) => {
      const v = vid.current;
      if (!v) return;
      if (e.isIntersecting) v.play().catch(() => {}); else v.pause();
    }, { threshold: 0.6 });
    io.observe(box.current);
    return () => io.disconnect();
  }, [m.is_video]);
  if (!m.is_video) return <img src={m.url} alt={m.caption || ''} />;
  const toggle = () => { const v = vid.current; if (v.paused) v.play(); else v.pause(); };
  return <div className="mwrap" ref={box}>
    <video ref={vid} src={m.url} loop playsInline muted={muted} preload="metadata" onClick={toggle} />
    <button className="mute-badge" aria-label="Sound" onClick={() => setMuted(!muted)}>{muted ? '🔇' : '🔊'}</button>
  </div>;
}

function Card({ m, me, reload, open }) {
  const [text, setText] = useState('');
  const [all, setAll] = useState(false);
  const likes = m.social_likes.length;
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
  const saved = (m.social_saves || []).some(x => x.user_id === me);
  const save = () => run(async () => {
    const t = supabase.from('social_saves');
    ok(await (saved ? t.delete().match({ post_id: m.id, user_id: me }) : t.insert({ post_id: m.id })));
    await reload();
  });
  const remove = () => confirm('Delete this post?') && run(async () => {
    ok(await supabase.from('social_media').delete().eq('id', m.id));
    if (m.path) await supabase.storage.from('media').remove([m.path]);
    await reload();
  });
  const share = () => run(async () => {
    const data = { title: 'LIVE PULSE', text: m.title || m.caption || 'See this on LIVE PULSE', url: location.origin + import.meta.env.BASE_URL };
    if (navigator.share) await navigator.share(data).catch(() => {});
    else { await navigator.clipboard.writeText(data.url); alert('Link copied.'); }
  });
  const comments = all ? m.social_comments : m.social_comments.slice(-2);
  return <article className="card ig">
    <header>
      <button className="who" onClick={() => open(m.user_id)}><Avatar p={m.profiles} /><span><b>{name(m.profiles)}</b><small>{m.category}{m.is_question ? ' · Question' : ''}</small></span></button>
      {m.user_id === me && <button onClick={remove} aria-label="Delete">⋯</button>}
    </header>
    {m.url && <Media m={m} />}
    <div className="acts">
      <button onClick={like} aria-label="Like">{liked ? '❤️' : '🤍'}</button>
      <button onClick={() => setAll(true)} aria-label="Comments">💬</button>
      <button onClick={share} aria-label="Share">➤</button>
      <button className={saved ? 'push' : 'push dim'} onClick={save} aria-label="Save">🔖</button>
    </div>
    <div className="body">
      {likes > 0 && <p><b>{likes} like{likes > 1 ? 's' : ''}</b></p>}
      {m.title && <h3>{m.title}</h3>}
      {m.caption && <p><b>{name(m.profiles)}</b> {m.caption}</p>}
      {!all && m.social_comments.length > 2 && <button className="more" onClick={() => setAll(true)}>View all {m.social_comments.length} comments</button>}
      {comments.map(c => <p key={c.id}><b>{name(c.profiles)}</b> {c.body}</p>)}
      <form onSubmit={comment}><input value={text} onChange={e => setText(e.target.value)} placeholder="Add a comment…" /><button>Post</button></form>
      <small className="ago">{timeAgo(m.created_at)}</small>
    </div>
  </article>;
}

import reel1 from './reel1.mp4';
import reel2 from './reel2.mp4';
import reel3 from './reel3.mp4';

const SUGGESTED = [[reel1, 'Agriculture'], [reel2, 'Students'], [reel3, 'Neighbourhood']];
const TABS = { Home: 'home', Questions: 'home', Reels: 'reels', 'Find People': 'search', Messages: 'chat', 'My Profile': 'profile' };

export default function Social({ me, page, category, search: find, onNew }) {
  const [grid, setGrid] = useState('post');
  const [openId, setOpenId] = useState(null);
  const [editing, setEditing] = useState(false);
  const [tab, setTab] = useState(TABS[page] || 'home');
  const [media, setMedia] = useState([]);
  const [people, setPeople] = useState([]);
  const [follows, setFollows] = useState([]);
  const [viewId, setViewId] = useState(me);
  const [chat, setChat] = useState(null);
  const [msgs, setMsgs] = useState([]);
  const [story, setStory] = useState(null);
  const [q, setQ] = useState('');

  const load = useCallback(() => run(async () => {
    setMedia(ok(await supabase.from('social_media')
      .select('*, profiles!social_media_user_id_fkey(*), social_likes(user_id), social_comments(id,body,profiles(username)), social_saves(user_id)')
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

  const shown = media.filter(m => (category === 'All' || m.category === category)
    && (page !== 'Questions' || m.is_question)
    && `${m.title} ${m.caption} ${m.category}`.toLowerCase().includes(find.toLowerCase()));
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
  const followUser = (id, on) => run(async () => {
    const t = supabase.from('social_follows');
    ok(await (on ? t.delete().match({ follower_id: me, following_id: id }) : t.insert({ following_id: id })));
    await load();
  });
  const thumbs = (list, empty) => <div className="ig-grid">
    {list.map(m => <button key={m.id} onClick={() => setOpenId(m.id)}>
      {!m.url ? <span>{m.title}</span> : m.is_video ? <video src={m.url + '#t=0.1'} muted preload="metadata" /> : <img src={m.url} alt="" />}
      <i>{m.is_video ? '▶ ' : ''}❤️ {m.social_likes.length}</i></button>)}
    {!list.length && <p>{empty}</p>}
  </div>;
  const viewer = media.filter(m => m.id === openId).map(m => <div className="viewer" key={m.id}><button onClick={() => setOpenId(null)}>✕ Close</button><div>{card(m)}</div></div>);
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
  const searchBox = <input value={q} onChange={e => setQ(e.target.value)} placeholder="Search people" />;

  return <div className="social">
      {tab === 'home' && <>
        {shown.filter(m => m.kind !== 'story').map(card)}
        {page === 'Home' && SUGGESTED.filter(([, c]) => category === 'All' || c === category).map(([src, c]) =>
          <article className="card" key={src}><header><b>LIVE PULSE</b><small>Suggested, {c}</small></header>
            <video src={src} autoPlay muted loop playsInline controls /></article>)}
        {page === 'Questions' && !shown.some(m => m.kind !== 'story') && <p>No questions yet. Press “Create” to ask one.</p>}
      </>}
      {tab === 'reels' && <Reels me={me} reload={load} open={open} follows={follows} followUser={followUser} onNew={onNew}
        items={shown.filter(m => m.kind === 'reel')}
        suggested={SUGGESTED.filter(([, c]) => category === 'All' || c === category)} />}
      {tab === 'search' && <>
        <div className="ex-bar">{searchBox}<button onClick={() => setTab('saved')} aria-label="Saved">🔖</button></div>
        {q && list(p => open(p.id))}
        {thumbs(media.filter(m => m.kind !== 'story' && (m.url || q) && `${m.title} ${m.caption} ${m.category}`.toLowerCase().includes(q.toLowerCase())), 'Nothing found.')}
        {viewer}
      </>}
      {tab === 'saved' && <>
        <div className="ex-bar"><button onClick={() => setTab('search')}>←</button><b>Saved</b></div>
        {thumbs(media.filter(m => (m.social_saves || []).some(x => x.user_id === me)), 'Tap 🔖 on a post or reel to save it here.')}
        {viewer}
      </>}
      {tab === 'settings' && <Settings back={() => setTab('profile')} saved={() => setTab('saved')} />}
      {tab === 'chat' && (!chat ? <>{searchBox}{list(setChat)}</> : <>
        <button onClick={() => setChat(null)}>← Back</button> <b>{name(chat)}</b>
        <div className="msgs">{msgs.map(m => <p key={m.id} className={m.sender_id === me ? 'mine' : ''}>{m.body}</p>)}</div>
        <form onSubmit={send}><input name="msg" placeholder="Message" /><button>Send</button></form>
      </>)}
      {tab === 'profile' && user && <>
        <div className="ig-head">
          <Avatar p={user} />
          <div>
            <h2>{name(user)}</h2>
            <p>{user.display_name}</p>
            <p className="ig-stats"><span><b>{media.filter(m => m.user_id === viewId && m.kind !== 'story').length}</b> posts</span><span><b>{follows.filter(f => f.following_id === viewId).length}</b> followers</span><span><b>{follows.filter(f => f.follower_id === viewId).length}</b> following</span></p>
            <p className="ig-bio">{user.bio}</p>
          </div>
        </div>
        <div className="ig-actions">{viewId === me
          ? <><button onClick={() => setEditing(!editing)}>Edit profile</button><button onClick={() => setTab('settings')}>⚙️ Settings</button></>
          : <><button onClick={follow}>{following ? 'Unfollow' : 'Follow'}</button><button onClick={() => { setChat(user); setTab('chat'); }}>Message</button></>}
        </div>
        {viewId === me && editing && <form className="stack" onSubmit={saveProfile}>
          <input name="display" defaultValue={user.display_name || ''} placeholder="Name" />
          <textarea name="bio" rows="4" defaultValue={user.bio || ''} placeholder="Bio" />
          <label className="photo-btn">Change profile photo<input name="photo" type="file" accept="image/*" hidden onChange={e => e.target.form.requestSubmit()} /></label>
          <button className="primary">Save profile</button></form>}
        {viewId === me && <button className="ig-new" onClick={onNew}><span>＋</span>New</button>}
        <div className="ig-tabs">{[['post', '▦ Posts'], ['reel', '🎬 Reels']].map(([k, label]) =>
          <button key={k} className={grid === k ? 'on' : ''} onClick={() => setGrid(k)}>{label}</button>)}</div>
        <div className="ig-grid">{media.filter(m => m.user_id === viewId && m.kind === grid).map(m =>
          <button key={m.id} onClick={() => setOpenId(m.id)}>
            {!m.url ? <span>{m.title}</span> : m.is_video ? <video src={m.url + '#t=0.1'} muted preload="metadata" /> : <img src={m.url} alt={m.title || ''} />}
          </button>)}</div>
        {media.filter(m => m.id === openId).map(m => <div className="viewer" key={m.id}><button onClick={() => setOpenId(null)}>✕ Close</button><div>{card(m)}</div></div>)}
      </>}
    {story && <div className="viewer" onClick={() => setStory(null)}><button>✕ Close</button><div onClick={e => e.stopPropagation()}><Media m={story} /><p>{story.caption}</p></div></div>}
  </div>;
}

export function Composer({ me, categories, done, initialKind }) {
  const [busy, setBusy] = useState(false);
  const [kind, setKind] = useState(initialKind || 'post');
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState('');
  useEffect(() => {
    if (!file) return setPreview('');
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);
  const submit = (e) => {
    e.preventDefault();
    const f = e.target;
    const video = !!file && file.type.startsWith('video/');
    if (kind !== 'post' && !file) return alert('Pehle photo ya video chuno.');
    if (kind === 'reel' && !video) return alert('A reel needs a video.');
    setBusy(true);
    run(async () => {
      const saved = file ? await upload(me, file) : {};
      ok(await supabase.from('social_media').insert({ ...saved, kind, is_video: video, category: f.category.value,
        is_question: f.question.checked, title: f.heading.value.trim(), caption: f.caption.value.trim() }));
      done(kind);
    }).finally(() => setBusy(false));
  };
  return <form onSubmit={submit}>
    <label className="picker">
      {!preview ? <span><b>＋</b>{kind === 'reel' ? 'Tap to select a video' : 'Tap to select photo or video'}</span>
        : file.type.startsWith('video/') ? <video src={preview} autoPlay muted loop playsInline />
        : <img src={preview} alt="Selected" />}
      <input type="file" className="hidden-file" accept={kind === 'reel' ? 'video/*' : 'image/*,video/*'} onChange={e => setFile(e.target.files[0] || null)} />
    </label>
    <label className="photo-btn">📷 Open camera<input type="file" accept="image/*,video/*" capture="environment" hidden onChange={e => setFile(e.target.files[0] || null)} /></label>
    <label>Upload as<select value={kind} onChange={e => { setKind(e.target.value); setFile(null); }}><option value="post">Post</option><option value="reel">Reel</option><option value="story">Story (24 hours)</option></select></label>
    <label>Category<select name="category">{categories.map(c => <option key={c.name}>{c.name}</option>)}</select></label>
    <label>Title<input name="heading" maxLength="150" required /></label>
    <label>Details<textarea name="caption" rows="3" maxLength="5000" /></label>
    <label><span><input name="question" type="checkbox" style={{ width: 'auto' }} /> This is a question</span></label>
    <button className="primary-button full-button" disabled={busy}>{busy ? 'Uploading…' : 'Share'}</button>
  </form>;
}

export function Stories({ me, onNew }) {
  const [list, setList] = useState([]);
  const [mine, setMine] = useState(null);
  const [story, setStory] = useState(null);
  useEffect(() => { run(async () => {
    setList(ok(await supabase.from('social_media').select('*, profiles!social_media_user_id_fkey(*)')
      .eq('kind', 'story').order('created_at', { ascending: false }).limit(50)));
    setMine(ok(await supabase.from('profiles').select('*').eq('id', me).maybeSingle()));
  }); }, [me]);
  return <div className="social">
    <div className="stories">
      <button onClick={onNew}><span className="ring add"><Avatar p={mine} /><i>＋</i></span><small>Your story</small></button>
      {list.map(m => <button key={m.id} onClick={() => setStory(m)}><span className="ring"><Avatar p={m.profiles} /></span><small>{name(m.profiles)}</small></button>)}
    </div>
    {story && <div className="viewer" onClick={() => setStory(null)}><button>✕ Close</button><div onClick={e => e.stopPropagation()}><Media m={story} /><p>{story.title}</p></div></div>}
  </div>;
}

function Reels({ items, suggested, me, reload, open, follows, followUser, onNew }) {
  const [muted, setMuted] = useState(true);
  const [mode, setMode] = useState('all');
  const mine = items.filter(m => mode === 'all' || follows.some(f => f.follower_id === me && f.following_id === m.user_id));
  const all = [...mine, ...(mode === 'all' ? suggested.map(([src, c]) => ({ id: src, url: src, category: c, suggested: true })) : [])];
  return <div className="rl-outer">
    <div className="rl-top">
      <button onClick={onNew} aria-label="Create">＋</button>
      <button className={mode === 'all' ? 'on' : ''} onClick={() => setMode('all')}>Reels</button>
      <button className={mode === 'friends' ? 'on' : ''} onClick={() => setMode('friends')}>Friends</button>
    </div>
    <div className="rl-wrap">
      {all.length === 0 && <p className="rl-empty">{mode === 'friends' ? 'Reels from people you follow will show here.' : 'No reels yet. Press ＋ to share one.'}</p>}
      {all.map(m => <Reel key={m.id} m={m} me={me} reload={reload} open={open} muted={muted} setMuted={setMuted}
        following={follows.some(f => f.follower_id === me && f.following_id === m.user_id)} followUser={followUser} />)}
    </div>
  </div>;
}

function Reel({ m, me, reload, open, muted, setMuted, following, followUser }) {
  const box = useRef(null);
  const vid = useRef(null);
  const tap = useRef(0);
  const [paused, setPaused] = useState(false);
  const [pop, setPop] = useState(false);
  const [sheet, setSheet] = useState(false);
  const [text, setText] = useState('');
  const likes = m.social_likes || [];
  const liked = likes.some(l => l.user_id === me);

  useEffect(() => {
    const v = vid.current;
    const io = new IntersectionObserver(([e]) => {
      if (e.isIntersecting) { v.play().then(() => setPaused(false)).catch(() => setPaused(true)); }
      else { v.pause(); v.currentTime = 0; }
    }, { threshold: 0.7 });
    io.observe(box.current);
    return () => io.disconnect();
  }, []);

  const like = () => run(async () => {
    const t = supabase.from('social_likes');
    ok(await (liked ? t.delete().match({ post_id: m.id, user_id: me }) : t.insert({ post_id: m.id })));
    await reload();
  });
  const saved = (m.social_saves || []).some(x => x.user_id === me);
  const save = () => run(async () => {
    const t = supabase.from('social_saves');
    ok(await (saved ? t.delete().match({ post_id: m.id, user_id: me }) : t.insert({ post_id: m.id })));
    await reload();
  });
  const press = () => {
    const now = Date.now();
    if (now - tap.current < 300) {
      tap.current = 0; setPop(true); setTimeout(() => setPop(false), 700);
      if (!liked && !m.suggested) like();
      return;
    }
    tap.current = now;
    setTimeout(() => {
      if (tap.current === now) { const v = vid.current; if (v.paused) { v.play(); setPaused(false); } else { v.pause(); setPaused(true); } }
    }, 300);
  };
  const share = () => run(async () => {
    const data = { title: 'LIVE PULSE', text: m.title || m.caption || 'Watch this reel on LIVE PULSE', url: location.origin + import.meta.env.BASE_URL };
    if (navigator.share) await navigator.share(data).catch(() => {});
    else { await navigator.clipboard.writeText(data.url); alert('Link copied.'); }
  });
  const comment = (e) => { e.preventDefault(); if (text.trim()) run(async () => {
    ok(await supabase.from('social_comments').insert({ post_id: m.id, body: text.trim() }));
    setText(''); await reload();
  }); };
  const remove = () => confirm('Delete this reel?') && run(async () => {
    ok(await supabase.from('social_media').delete().eq('id', m.id));
    await supabase.storage.from('media').remove([m.path]);
    await reload();
  });
  const who = m.suggested ? 'LIVE PULSE' : name(m.profiles);

  return <section className="rl" ref={box}>
    <video ref={vid} src={m.url} loop playsInline muted={muted} preload="metadata" onClick={press} />
    {paused && <span className="rl-big">▶</span>}
    {pop && <span className="rl-big heart">❤️</span>}
    <button className="rl-mute" onClick={() => setMuted(!muted)} aria-label="Sound">{muted ? '🔇' : '🔊'}</button>
    <div className="rl-side">
      {!m.suggested && <>
        <button onClick={like}><b>{liked ? '❤️' : '🤍'}</b><small>{likes.length}</small></button>
        <button onClick={() => setSheet(true)}><b>💬</b><small>{(m.social_comments || []).length}</small></button>
      </>}
      <button onClick={share}><b>➤</b><small>Share</small></button>
      {!m.suggested && <button onClick={save}><b>{saved ? '🔖' : '📑'}</b><small>Save</small></button>}
      {m.user_id === me && <button onClick={remove}><b>🗑</b><small>Delete</small></button>}
    </div>
    <div className="rl-info">
      <div className="rl-who"><button onClick={() => !m.suggested && open(m.user_id)}>{!m.suggested && <Avatar p={m.profiles} />} <b>{who}</b></button>
        {!m.suggested && m.user_id !== me && !following && <button className="rl-follow" onClick={() => followUser(m.user_id, false)}>Follow</button>}</div>
      {m.title && <p><b>{m.title}</b></p>}
      {m.caption && <p>{m.caption}</p>}
      <small>{m.category}{m.suggested ? ' · Suggested' : ''}</small>
    </div>
    {sheet && <div className="rl-sheet">
      <header><b>Comments</b><button onClick={() => setSheet(false)}>✕</button></header>
      <div>{(m.social_comments || []).map(c => <p key={c.id}><b>{name(c.profiles)}</b> {c.body}</p>)}
        {!(m.social_comments || []).length && <p>No comments yet.</p>}</div>
      <form onSubmit={comment}><input value={text} onChange={e => setText(e.target.value)} placeholder="Add a comment…" /><button>Post</button></form>
    </div>}
  </section>;
}

function Settings({ back, saved }) {
  const [state, setState] = useState({});
  const stream = (c) => async () => { const m = await navigator.mediaDevices.getUserMedia(c); m.getTracks().forEach(t => t.stop()); };
  const rows = [
    ['Camera', '📷', stream({ video: true })],
    ['Microphone', '🎙️', stream({ audio: true })],
    ['Location', '📍', () => new Promise((yes, no) => navigator.geolocation.getCurrentPosition(yes, no))],
    ['Notifications', '🔔', async () => { if ((await Notification.requestPermission()) !== 'granted') throw new Error('denied'); }],
    ['Contacts', '👥', async () => { await navigator.contacts.select(['name'], { multiple: true }); }],
  ];
  const ask = async (name, fn) => {
    try { await fn(); setState(x => ({ ...x, [name]: 'Allowed' })); }
    catch { setState(x => ({ ...x, [name]: 'Not allowed' })); }
  };
  const supported = (n) => n !== 'Contacts' || typeof navigator.contacts?.select === 'function';
  return <div className="settings">
    <div className="ex-bar"><button onClick={back}>←</button><b>Settings and activity</b></div>
    <h4>How you use LIVE PULSE</h4>
    <button className="srow" onClick={saved}>🔖 Saved <span>›</span></button>
    <h4>Device permissions</h4>
    <p className="hint">Permissions are asked only when you tap Allow or use a feature.</p>
    {rows.map(([n, icon, fn]) => <div className="srow" key={n}>{icon} {n}
      {supported(n) ? <button onClick={() => ask(n, fn)}>{state[n] || 'Allow'}</button> : <span>Not supported</span>}</div>)}
    <div className="srow">🖼️ Photos and videos <span>Asked when you pick a file</span></div>
    <div className="srow">📞 Phone <span>Not available in a web app</span></div>
    <h4>Account</h4>
    <button className="srow" onClick={() => supabase.auth.signOut()}>🚪 Log out <span>›</span></button>
  </div>;
}
