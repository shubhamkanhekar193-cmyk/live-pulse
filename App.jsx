
import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity, ArrowRight, Bell, Bookmark, BriefcaseBusiness, Check,
  ChevronDown, CircleHelp, Compass, Globe2, GraduationCap, Home,
  Leaf, LogIn, Menu, MessageCircle, Plus, Search, Send, ShieldCheck,
  ThumbsUp, TrendingUp, UserRound, X, Flag, LogOut
} from 'lucide-react';

import { supabase } from './supabase';

const fallbackCategories = [
  { name: 'Neighbourhood', icon: Home, color: 'mint', desc: 'Local questions, events and updates' },
  { name: 'Business & Market', icon: BriefcaseBusiness, color: 'peach', desc: 'Local business and market information' },
  { name: 'Agriculture', icon: Leaf, color: 'green', desc: 'Farming questions and experiences' },
  { name: 'News & Updates', icon: Activity, color: 'blue', desc: 'Important community updates' },
  { name: 'World', icon: Globe2, color: 'pink', desc: 'International information and discussion' },
  { name: 'Knowledge', icon: GraduationCap, color: 'yellow', desc: 'Learning, technology and useful answers' },
];

const initialPosts = [
  {
    id: 'sample-1',
    type: 'Question',
    category: 'Neighbourhood',
    author: 'LIVE PULSE',
    place: 'Example content',
    title: 'Welcome to LIVE PULSE',
    body: 'This is sample content for the interface. Real community posts will be connected in the next development phase.',
    likes: 0,
    comments: 0,
    answers: 0,
    liked: false
  },
];

function App() {
  const [page, setPage] = useState('Home');
  const [activeCategory, setActiveCategory] = useState('All');
  const [posts, setPosts] = useState(initialPosts);
  const [showComposer, setShowComposer] = useState(false);
  const [showAuth, setShowAuth] = useState('');
  const [search, setSearch] = useState('');
  const [mobileMenu, setMobileMenu] = useState(false);
  const [toast, setToast] = useState('');
  const [draft, setDraft] = useState({
    type: 'question',
    category: 'Neighbourhood',
    title: '',
    body: ''
  });
  const [commentOpen, setCommentOpen] = useState(null);
  const [comments, setComments] = useState({});
  const [commentDraft, setCommentDraft] = useState('');
  const [reported, setReported] = useState([]);
  const [session, setSession] = useState(null);
  const [profile, setProfile] = useState(null);
  const [authMode, setAuthMode] = useState('signup');
  const [authForm, setAuthForm] = useState({
    displayName: '',
    username: '',
    email: '',
    password: ''
  });
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState('');
  const [postBusy, setPostBusy] = useState(false);

  const notify = (message) => {
    setToast(message);
  };

  // Hide the toast 3 seconds after the latest message
  useEffect(() => {
    if (!toast) return undefined;
    const timer = window.setTimeout(() => setToast(''), 3000);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const openAuth = (mode) => {
    setAuthMode(mode);
    setAuthError('');
    setAuthForm(prev => ({ ...prev, password: '' }));
    setShowAuth(mode === 'login' ? 'Login' : 'Create account');
  };

  // Supabase authentication initialization
  useEffect(() => {
    let alive = true;

    if (!supabase) {
      notify('Supabase is not configured. Please check deployment settings.');
      return () => {
        alive = false;
      };
    }

    supabase.auth.getSession().then(({ data, error }) => {
      if (!alive) return;

      if (error) notify(error.message);

      setSession(data?.session || null);
    }).catch(error => {
      if (alive) notify(error.message || 'Could not load session.');
    });

    const { data: listener } = supabase.auth.onAuthStateChange(
      (_event, newSession) => {
        if (alive) setSession(newSession);
      }
    );

    return () => {
      alive = false;
      listener?.subscription?.unsubscribe();
    };
  }, []);

  // Load user profile
  useEffect(() => {
    let alive = true;

    async function loadProfile() {
      if (!supabase || !session?.user) {
        setProfile(null);
        return;
      }

      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', session.user.id)
        .maybeSingle();

      if (!alive) return;

      if (error) {
        notify('Signed in, but profile could not load: ' + error.message);
        return;
      }

      setProfile(data);
    }

    loadProfile();

    return () => {
      alive = false;
    };
  }, [session]);

  const filteredPosts = useMemo(
    () =>
      posts.filter(
        p =>
          (activeCategory === 'All' || p.category === activeCategory) &&
          `${p.title} ${p.body} ${p.category}`
            .toLowerCase()
            .includes(search.toLowerCase())
      ),
    [posts, activeCategory, search]
  );

  const navigate = (next) => {
    setPage(next);
    setMobileMenu(false);
    if (next !== 'Home') setActiveCategory('All');
  };

  const toggleLike = (id) => {
    if (!session) {
      openAuth('login');
      return notify('Please log in before liking a post.');
    }

    notify('Likes will be connected to the database in the next phase.');
  };

  // Publish post
  const publish = async (e) => {
    e.preventDefault();

    if (!supabase) {
      return notify('Supabase is not configured. Please check deployment settings.');
    }

    if (!session) {
      setShowComposer(false);
      openAuth('login');
      return notify('Please log in to create a post.');
    }

    if (!draft.title.trim() || !draft.body.trim()) {
      return notify('Please add a title and details.');
    }

    if (postBusy) return;
    setPostBusy(true);

    try {
      const { data: category, error: categoryError } = await supabase
        .from('categories')
        .select('id')
        .eq('name', draft.category)
        .single();

      if (categoryError) {
        return notify('Could not find category: ' + categoryError.message);
      }

      const { error } = await supabase.from('posts').insert({
        author_id: session.user.id,
        category_id: category.id,
        post_type: draft.type,
        title: draft.title.trim(),
        body: draft.body.trim(),
        status: 'pending'
      });

      if (error) {
        return notify('Post could not be submitted: ' + error.message);
      }

      setShowComposer(false);
      setDraft({
        type: 'question',
        category: 'Neighbourhood',
        title: '',
        body: ''
      });

      notify('Your post was submitted for moderator review.');
    } catch (error) {
      notify(error.message || 'Post could not be submitted.');
    } finally {
      setPostBusy(false);
    }
  };

  const addComment = (id, e) => {
    e.preventDefault();

    if (!session) {
      openAuth('login');
      return;
    }

    if (!commentDraft.trim()) return;

    notify('Comments will be connected in the next phase.');
    setCommentDraft('');
  };

  const reportPost = (id) => {
    if (!session) {
      openAuth('login');
      return notify('Please log in to report content.');
    }

    setReported(prev => [...prev, id]);
    notify('Reporting will be connected to the moderation database in the next phase.');
  };

  // Login and signup
  const submitAuth = async (e) => {
    e.preventDefault();
    setAuthError('');

    if (!supabase) {
      setAuthError('Supabase is not configured. Please check GitHub Actions environment variables.');
      return;
    }

    setAuthBusy(true);

    try {
      if (authMode === 'signup') {
        if (!/^[a-z0-9_]{3,24}$/i.test(authForm.username.trim())) {
          setAuthError('Username must be 3–24 characters and use only letters, numbers or underscores.');
          return;
        }

        const { data, error } = await supabase.auth.signUp({
          email: authForm.email.trim(),
          password: authForm.password,
          options: {
            emailRedirectTo: window.location.origin + import.meta.env.BASE_URL,
            data: {
              username: authForm.username.trim().toLowerCase(),
              display_name: authForm.displayName.trim() || authForm.username.trim()
            }
          }
        });

        if (error) throw error;

        if (data.session) {
          setShowAuth('');
          notify('Account created successfully. Welcome to LIVE PULSE!');
        } else {
          setShowAuth('');
          notify('Account created. Check your email and confirm your address before logging in.');
        }
      } else {
        const { error } = await supabase.auth.signInWithPassword({
          email: authForm.email.trim(),
          password: authForm.password
        });

        if (error) throw error;

        setShowAuth('');
        notify('You are now logged in.');
      }
    } catch (error) {
      setAuthError(error.message || 'Authentication failed. Please try again.');
    } finally {
      setAuthBusy(false);
    }
  };

  // Logout
  const logout = async () => {
    if (!supabase) {
      return notify('Supabase is not configured.');
    }

    const { error } = await supabase.auth.signOut();

    if (error) {
      notify(error.message);
    } else {
      setProfile(null);
      setAuthForm({ displayName: '', username: '', email: '', password: '' });
      notify('You have logged out.');
    }
  };

  const navItems = [
    { label: 'Home', icon: Home },
    { label: 'Explore', icon: Compass },
    { label: 'Questions', icon: CircleHelp },
    { label: 'My Profile', icon: UserRound }
  ];

  const visiblePosts =
    page === 'Questions'
      ? filteredPosts.filter(p => p.type === 'Question')
      : filteredPosts;

  return (
    <div className="app-shell">
      <header className="topbar">
        <button
          className="mobile-menu icon-button"
          onClick={() => setMobileMenu(!mobileMenu)}
          aria-label="Toggle navigation"
        >
          <Menu size={21} />
        </button>

        <button className="brand" onClick={() => navigate('Home')}>
          <span className="brand-mark"><Activity size={22} /></span>
          <span>LIVE <b>PULSE</b></span>
        </button>

        <div className="top-search">
          <Search size={17} />
          <input
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Search questions, updates and communities..."
          />
        </div>

        <div className="top-actions">
          <button
            className="icon-button notification"
            onClick={() => notify('You are all caught up!')}
            aria-label="Notifications"
          >
            <Bell size={19} /><i />
          </button>

          {session ? (
            <>
              <span className="welcome-user">
                Hi, {profile?.display_name || session.user.email?.split('@')[0]}
              </span>
              <button className="login-button logout-button" onClick={logout}>
                <LogOut size={16} /> Log out
              </button>
            </>
          ) : (
            <>
              <button
                className="login-button"
                onClick={() => openAuth('login')}
              >
                <LogIn size={16} /> Log in
              </button>

              <button
                className="signup-button"
                onClick={() => openAuth('signup')}
              >
                Join LIVE PULSE <ArrowRight size={16} />
              </button>
            </>
          )}
        </div>
      </header>

      <div className="layout">
        <aside className={`sidebar ${mobileMenu ? 'open' : ''}`}>
          <div className="side-label">MENU</div>

          {navItems.map(item => (
            <button
              key={item.label}
              className={`nav-item ${page === item.label ? 'selected' : ''}`}
              onClick={() => navigate(item.label)}
            >
              <item.icon size={18} />
              {item.label}
            </button>
          ))}

          <div className="side-divider" />
          <div className="side-label">INFORMATION CATEGORIES</div>

          {fallbackCategories.map(cat => (
            <button
              key={cat.name}
              className={`category-nav ${activeCategory === cat.name ? 'selected' : ''}`}
              onClick={() => {
                setActiveCategory(cat.name);
                setPage('Home');
                setMobileMenu(false);
              }}
            >
              <span className={`mini-icon ${cat.color}`}>
                <cat.icon size={15} />
              </span>
              {cat.name}
            </button>
          ))}

          <div className="sidebar-bottom">
            <div className="safe-card">
              <ShieldCheck size={20} />
              <b>A respectful community</b>
              <p>Share useful information. Respect every member. Report harmful content.</p>
              <button onClick={() => notify('Community guidelines will be available in the next setup step.')}>
                Community guidelines <ArrowRight size={13} />
              </button>
            </div>
            <span className="copyright">© 2026 LIVE PULSE · Beta</span>
          </div>
        </aside>

        <main className="main-content">
          <div className="mobile-welcome">
            <span className="eyebrow">COMMUNITY INFORMATION NETWORK</span>
            <h1>What's happening <span>around you?</span></h1>
          </div>

          {page === 'Home' && (
            <>
              <section className="hero-banner">
                <div className="hero-copy">
                  <span className="eyebrow">ONE WORLD. MANY COMMUNITIES.</span>
                  <h1>Good information<br />moves us <em>forward.</em></h1>
                  <p>Ask questions, share useful updates and help people in your community.</p>
                  <button className="hero-cta" onClick={() => setShowComposer(true)}>
                    <Plus size={17} /> Create a post
                  </button>
                </div>

                <div className="hero-art">
                  <div className="orbit orbit-one" />
                  <div className="orbit orbit-two" />
                  <div className="hero-globe"><Globe2 size={76} /></div>
                  <span className="float-tag tag-one">Local updates</span>
                  <span className="float-tag tag-two">Helpful answers</span>
                  <span className="float-tag tag-three">Global voices</span>
                </div>
              </section>

              <section className="section-block">
                <div className="section-heading">
                  <div>
                    <span className="eyebrow">BROWSE BY TOPIC</span>
                    <h2>Explore categories</h2>
                  </div>
                  <button className="text-link" onClick={() => navigate('Explore')}>
                    View all <ArrowRight size={15} />
                  </button>
                </div>

                <div className="category-grid">
                  {fallbackCategories.map(cat => (
                    <button
                      key={cat.name}
                      className="category-card"
                      onClick={() => setActiveCategory(cat.name)}
                    >
                      <span className={`category-icon ${cat.color}`}>
                        <cat.icon size={21} />
                      </span>
                      <b>{cat.name}</b>
                      <small>{cat.desc}</small>
                      <ArrowRight className="category-arrow" size={16} />
                    </button>
                  ))}
                </div>
              </section>
            </>
          )}

          {page === 'Explore' && (
            <section className="page-heading">
              <span className="eyebrow">DISCOVER</span>
              <h1>Explore communities</h1>
              <p>Choose a topic to find useful information and conversations.</p>

              <div className="explore-grid">
                {fallbackCategories.map(cat => (
                  <button
                    key={cat.name}
                    className="category-card explore-card"
                    onClick={() => {
                      setActiveCategory(cat.name);
                      setPage('Home');
                    }}
                  >
                    <span className={`category-icon ${cat.color}`}>
                      <cat.icon size={22} />
                    </span>
                    <b>{cat.name}</b>
                    <small>{cat.desc}</small>
                    <span className="text-link">Explore <ArrowRight size={14} /></span>
                  </button>
                ))}
              </div>
            </section>
          )}

          {page === 'My Profile' && (
            <section className="profile-placeholder">
              <div className="profile-avatar">
                {profile?.display_name?.charAt(0) || 'Y'}
              </div>
              <span className="eyebrow">YOUR COMMUNITY SPACE</span>
              <h1>{profile?.display_name || 'Your profile'}</h1>
              <p>
                {session
                  ? [profile?.username && `@${profile.username}`, profile?.bio || 'Welcome to your LIVE PULSE profile.']
                      .filter(Boolean)
                      .join(' · ')
                  : 'Log in to view your profile and participate in community discussions.'}
              </p>
              {!session && (
                <button
                  className="primary-button"
                  onClick={() => openAuth('signup')}
                >
                  Create your account <ArrowRight size={16} />
                </button>
              )}
            </section>
          )}

          {page === 'Questions' && (
            <section className="page-heading">
              <span className="eyebrow">COMMUNITY Q&A</span>
              <h1>Questions that need answers</h1>
              <p>Share what you know. Help someone move forward.</p>
            </section>
          )}

          {(page === 'Home' || page === 'Questions') && (
            <section className="feed-section">
              <div className="section-heading feed-heading">
                <div>
                  <span className="eyebrow">COMMUNITY CONVERSATION</span>
                  <h2>
                    {activeCategory === 'All'
                      ? (page === 'Questions' ? 'Recent questions' : 'Latest from the community')
                      : activeCategory}
                  </h2>
                </div>

                <div className="feed-controls">
                  <button className="filter-button" onClick={() => setActiveCategory('All')}>
                    {activeCategory === 'All' ? 'All topics' : 'Clear filter'}
                    <ChevronDown size={15} />
                  </button>
                  <button className="write-button" onClick={() => setShowComposer(true)}>
                    <Plus size={16} /> Create post
                  </button>
                </div>
              </div>

              {visiblePosts.length === 0 ? (
                <div className="empty-state">
                  <Search size={30} />
                  <h3>No posts found</h3>
                  <p>Try another search or choose a different category.</p>
                  <button
                    className="text-link"
                    onClick={() => {
                      setSearch('');
                      setActiveCategory('All');
                    }}
                  >
                    Clear filters
                  </button>
                </div>
              ) : (
                <div className="post-list">
                  {visiblePosts.map(post => (
                    <article className="post-card" key={post.id}>
                      <div className="post-top">
                        <div className="avatar">{post.author.charAt(0)}</div>
                        <div className="author-meta">
                          <b>{post.author}</b>
                          <small>{post.place}</small>
                        </div>
                        <span className={`post-type ${post.type.toLowerCase()}`}>
                          {post.type}
                        </span>
                        <button
                          className="more-button"
                          title="Report post"
                          onClick={() => reportPost(post.id)}
                        >
                          <Flag size={16} />
                        </button>
                      </div>

                      <div className="post-content">
                        <span className="post-category">{post.category}</span>
                        <h3>{post.title}</h3>
                        <p>{post.body}</p>
                      </div>

                      <div className="post-actions">
                        <button
                          className={post.liked ? 'liked' : ''}
                          onClick={() => toggleLike(post.id)}
                        >
                          <ThumbsUp size={16} /> {post.likes} Helpful
                        </button>

                        <button onClick={() => setCommentOpen(commentOpen === post.id ? null : post.id)}>
                          <MessageCircle size={16} />
                          {post.comments + (comments[post.id]?.length || 0)} Comments
                        </button>

                        {post.type === 'Question' && (
                          <button onClick={() => setCommentOpen(commentOpen === post.id ? null : post.id)}>
                            <Send size={15} />
                            {post.answers + (comments[post.id]?.length || 0)} Answers
                          </button>
                        )}

                        <button
                          className="save-action"
                          onClick={() => notify('Bookmarks will be connected in a later phase.')}
                        >
                          <Bookmark size={16} />
                        </button>
                      </div>

                      {commentOpen === post.id && (
                        <div className="comment-area">
                          <form onSubmit={e => addComment(post.id, e)}>
                            <input
                              value={commentDraft}
                              onChange={e => setCommentDraft(e.target.value)}
                              placeholder="Write a helpful, respectful response..."
                            />
                            <button type="submit" aria-label="Send comment">
                              <Send size={16} />
                            </button>
                          </form>
                        </div>
                      )}
                    </article>
                  ))}
                </div>
              )}
            </section>
          )}
        </main>

        <aside className="rightbar">
          <div className="right-card welcome-card">
            <div className="welcome-icon"><Globe2 size={23} /></div>
            <span className="eyebrow">WELCOME TO LIVE PULSE</span>
            <h3>Make information useful.</h3>
            <p>A place for questions, local updates and thoughtful conversations.</p>
            <button onClick={() => (session ? setShowComposer(true) : openAuth('signup'))}>
              {session ? 'Create a post' : 'Join the community'} <ArrowRight size={14} />
            </button>
          </div>

          <div className="right-card trending-card">
            <div className="right-title">
              <h3><TrendingUp size={17} /> Popular topics</h3>
              <span>PREVIEW</span>
            </div>

            {['Local water updates', 'Farming practices', 'Learning & technology', 'Community announcements'].map((t, i) => (
              <button
                className="trend-row"
                key={t}
                onClick={() => {
                  setSearch(t.split(' ')[0]);
                  setPage('Home');
                }}
              >
                <span>0{i + 1}</span>
                <b>{t}</b>
                <ArrowRight size={14} />
              </button>
            ))}
          </div>

          <div className="right-card safety-note">
            <ShieldCheck size={19} />
            <div>
              <b>Keep it helpful</b>
              <p>Harassment, dating solicitation, scams and illegal activity are not welcome here.</p>
              <button onClick={() => notify('Safety guidelines will be added to the live moderation flow.')}>
                Safety standards <ArrowRight size={13} />
              </button>
            </div>
          </div>

          <div className="right-footer">
            About · Guidelines · Privacy · Contact<br />
            LIVE PULSE is a community information platform.
          </div>
        </aside>
      </div>

      {/* Create post modal */}
      {showComposer && (
        <div
          className="modal-backdrop"
          onMouseDown={e => e.target === e.currentTarget && setShowComposer(false)}
        >
          <form className="modal" onSubmit={publish}>
            <div className="modal-head">
              <div>
                <span className="eyebrow">COMMUNITY CONTRIBUTION</span>
                <h2>Create a post</h2>
              </div>
              <button
                type="button"
                className="icon-button"
                onClick={() => setShowComposer(false)}
              >
                <X size={20} />
              </button>
            </div>

            <label>
              Post type
              <select value={draft.type} onChange={e => setDraft({ ...draft, type: e.target.value })}>
                <option value="question">Question</option>
                <option value="update">Update</option>
              </select>
            </label>

            <label>
              Category
              <select value={draft.category} onChange={e => setDraft({ ...draft, category: e.target.value })}>
                {fallbackCategories.map(c => <option key={c.name}>{c.name}</option>)}
              </select>
            </label>

            <label>
              Title
              <input
                maxLength="150"
                value={draft.title}
                onChange={e => setDraft({ ...draft, title: e.target.value })}
                placeholder="What would you like the community to know?"
                required
              />
            </label>

            <label>
              Details
              <textarea
                rows="5"
                maxLength="5000"
                value={draft.body}
                onChange={e => setDraft({ ...draft, body: e.target.value })}
                placeholder="Add useful context. Do not share private information about others."
                required
              />
            </label>

            <p className="modal-note">
              <ShieldCheck size={15} />
              New submissions are held for moderator review before appearing publicly.
            </p>

            <button className="primary-button full-button" type="submit" disabled={postBusy}>
              {postBusy ? 'Submitting…' : 'Submit for review'} <ArrowRight size={16} />
            </button>
          </form>
        </div>
      )}

      {/* Authentication modal */}
      {showAuth && (
        <div
          className="modal-backdrop"
          onMouseDown={e => e.target === e.currentTarget && setShowAuth('')}
        >
          <form className="modal auth-modal" onSubmit={submitAuth}>
            <div className="modal-head">
              <div>
                <span className="eyebrow">JOIN THE CONVERSATION</span>
                <h2>{authMode === 'login' ? 'Log in' : 'Create account'}</h2>
              </div>
              <button
                type="button"
                className="icon-button"
                onClick={() => setShowAuth('')}
              >
                <X size={20} />
              </button>
            </div>

            <p className="auth-intro">
              {authMode === 'login'
                ? 'Welcome back to LIVE PULSE.'
                : 'Create your account to take part in the community.'}
            </p>

            {authMode === 'signup' && (
              <>
                <label>
                  Display name
                  <input
                    value={authForm.displayName}
                    onChange={e => setAuthForm({ ...authForm, displayName: e.target.value })}
                    placeholder="Your name"
                    maxLength="60"
                    required
                  />
                </label>

                <label>
                  Username
                  <input
                    value={authForm.username}
                    onChange={e => setAuthForm({ ...authForm, username: e.target.value })}
                    placeholder="e.g. shubham_17"
                    minLength="3"
                    maxLength="24"
                    required
                  />
                </label>
              </>
            )}

            <label>
              Email address
              <input
                type="email"
                value={authForm.email}
                onChange={e => setAuthForm({ ...authForm, email: e.target.value })}
                placeholder="you@example.com"
                autoComplete="email"
                required
              />
            </label>

            <label>
              Password
              <input
                type="password"
                value={authForm.password}
                onChange={e => setAuthForm({ ...authForm, password: e.target.value })}
                placeholder={authMode === 'login' ? 'Your password' : 'At least 8 characters'}
                minLength={authMode === 'signup' ? 8 : undefined}
                autoComplete={authMode === 'login' ? 'current-password' : 'new-password'}
                required
              />
            </label>

            {authError && <p className="auth-error" role="alert">{authError}</p>}

            <button className="primary-button full-button" type="submit" disabled={authBusy}>
              {authBusy
                ? 'Please wait…'
                : authMode === 'login'
                  ? 'Log in'
                  : 'Create account'}
              <ArrowRight size={16} />
            </button>

            <p className="switch-auth">
              {authMode === 'login' ? 'New to LIVE PULSE?' : 'Already have an account?'}
              <button
                type="button"
                onClick={() => {
                  setAuthError('');
                  setAuthMode(authMode === 'login' ? 'signup' : 'login');
                }}
              >
                {authMode === 'login' ? 'Create account' : 'Log in'}
              </button>
            </p>
          </form>
        </div>
      )}

      {toast && (
        <div className="toast">
          <Check size={17} /> {toast}
        </div>
      )}
    </div>
  );
}

export default App;
