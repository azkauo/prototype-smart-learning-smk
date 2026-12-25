/**
 * Smart Learning SMK — Store Layer (Repository / Adapter Pattern)
 * Tahap 1: LocalStorageAdapter (siap GitHub Pages tanpa backend).
 * Tahap 2: Ganti adapter ke RestApiAdapter dengan endpoint identik schema.sql.
 */
import { evaluatePathway, countEffectiveHints } from './adaptive-engine.js';

const STORAGE_KEY = 'smart_learning_smk_db_v1';

export class RestApiAdapter {
  constructor(baseUrl = '/api') {
    this.baseUrl = baseUrl;
  }
  async request(path, options = {}) {
    const res = await fetch(`${this.baseUrl}${path}`, {
      headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
      ...options,
    });
    if (!res.ok) throw new Error(`HTTP ${res.status} pada ${path}`);
    return res.json();
  }
  // Placeholder kontrak Tahap 2 (sesuai Bab 3.E Blueprint):
  // submitDiagnostic(slug, payload) -> POST /api/topics/{slug}/diagnostic
  // sendMaterialHeartbeat(id, sec) -> POST /api/materials/{id}/heartbeat
  // resolveEscalation(id, note) -> POST /api/teacher/escalations/{id}/resolve
  // verifyAnswer(id, score, note) -> PATCH /api/teacher/answers/{id}/verify
  // revealAnonymous(targetType, targetId, reason) -> POST /api/teacher/moderation/reveal
}

function createInitialDb() {
  const now = new Date();
  const isoAgo = (minutes) => new Date(now.getTime() - minutes * 60000).toISOString();

  return {
    version: 1,
    active_role: 'siswa', // 'siswa' | 'guru'
    active_user_id: 1,
    settings: {
      count_auto_hints_as_penalty: true, // Kalibrasi uji coba guru (Edge Case #3)
      break_interval_minutes: 25,
      last_topic_slug: 'topologi-jaringan',
      ethics_confirmed_by_user: { 1: false },
    },
    users: [
      {
        id: 1,
        role: 'siswa',
        username: 'siswa.demo',
        display_name: 'Raka Pratama',
        class_name: 'X TJKT 1',
        font_scale: 'md',
        theme_mode: 'light',
        is_peer_mentor_opt_in: false,
      },
      {
        id: 2,
        role: 'siswa',
        username: 'nadia.putri',
        display_name: 'Nadia Putri',
        class_name: 'X TJKT 1',
        font_scale: 'md',
        theme_mode: 'light',
        is_peer_mentor_opt_in: true,
        mentor_topics: ['topologi-jaringan', 'pengalamatan-ip'],
        mentor_note: 'Siap bantu jelaskan urutan Switch, Router, dan Default Gateway.',
      },
      {
        id: 3,
        role: 'siswa',
        username: 'dimas.arya',
        display_name: 'Dimas Arya',
        class_name: 'X TJKT 1',
        font_scale: 'md',
        theme_mode: 'light',
        is_peer_mentor_opt_in: true,
        mentor_topics: ['topologi-jaringan', 'media-transmisi'],
        mentor_note: 'Suka bahas kabel UTP T568B dan perbandingan Fiber Optik.',
      },
      {
        id: 4,
        role: 'siswa',
        username: 'siti.rahma',
        display_name: 'Siti Rahma',
        class_name: 'X TJKT 1',
        font_scale: 'md',
        theme_mode: 'light',
        is_peer_mentor_opt_in: true,
        mentor_topics: ['pengalamatan-ip', 'media-transmisi'],
        mentor_note: 'Bisa diskusi santai soal subnetting /24 dan IP privat.',
      },
      {
        id: 5,
        role: 'siswa',
        username: 'fajar.nugroho',
        display_name: 'Fajar Nugroho',
        class_name: 'X TJKT 1',
        font_scale: 'md',
        theme_mode: 'light',
        is_peer_mentor_opt_in: false,
      },
      {
        id: 99,
        role: 'guru',
        username: 'hendra.wijaya',
        display_name: 'Bapak Hendra Wijaya, S.Kom.',
        class_name: 'X TJKT 1',
        font_scale: 'md',
        theme_mode: 'light',
        is_peer_mentor_opt_in: false,
      },
    ],
    student_topic_state: [
      {
        user_id: 1,
        topic_id: 1,
        topic_slug: 'topologi-jaringan',
        diagnostic_completed: false,
        preferred_format: 'text',
        current_pathway: 'dasar',
        last_two_avg_score: 0,
        last_hint_independence: 100,
        material_completion_pct: 0,
        latest_composite_score: 0,
        retry_cycle_count: 0,
        updated_at: isoAgo(15),
      },
      {
        user_id: 2,
        topic_id: 1,
        topic_slug: 'topologi-jaringan',
        diagnostic_completed: true,
        preferred_format: 'illustration',
        current_pathway: 'lanjutan',
        last_two_avg_score: 94,
        last_hint_independence: 100,
        material_completion_pct: 100,
        latest_composite_score: 96.4,
        retry_cycle_count: 0,
        updated_at: isoAgo(120),
      },
      {
        user_id: 3,
        topic_id: 1,
        topic_slug: 'topologi-jaringan',
        diagnostic_completed: true,
        preferred_format: 'video',
        current_pathway: 'lanjutan',
        last_two_avg_score: 88,
        last_hint_independence: 70,
        material_completion_pct: 100,
        latest_composite_score: 85.3,
        retry_cycle_count: 0,
        updated_at: isoAgo(95),
      },
      {
        user_id: 5,
        topic_id: 1,
        topic_slug: 'topologi-jaringan',
        diagnostic_completed: true,
        preferred_format: 'text',
        current_pathway: 'dasar',
        last_two_avg_score: 48,
        last_hint_independence: 0,
        material_completion_pct: 33,
        latest_composite_score: 33.75,
        retry_cycle_count: 2,
        updated_at: isoAgo(50),
      },
    ],
    material_progress: [],
    attempts: [],
    hint_events: [],
    teacher_escalations: [
      {
        id: 1,
        user_id: 5,
        student_name: 'Fajar Nugroho',
        topic_id: 1,
        topic_slug: 'topologi-jaringan',
        topic_title: 'Arsitektur & Topologi Jaringan Dasar',
        trigger_attempt_id: null,
        retry_cycle_at_trigger: 2,
        reason: 'Masih belum berhasil menyusun jalur Switch ke Router setelah 2 siklus ulang dan Hint 2.',
        status: 'open',
        assigned_teacher_id: 99,
        teacher_resolution_note: '',
        created_at: isoAgo(48),
        resolved_at: null,
      },
    ],
    forum_threads: [
      {
        id: 1,
        topic_id: 1,
        topic_slug: 'topologi-jaringan',
        author_id: 5,
        title: 'Kenapa komputer lab tidak boleh langsung disambung ke Internet tanpa Router?',
        body: 'Aku masih bingung membedakan fungsi Switch dan Router. Kalau semua PC langsung pakai kabel ke modem/ISP memang tidak bisa ya?',
        is_anonymous: true,
        ethics_confirmed: true,
        status: 'active',
        created_at: isoAgo(180),
      },
      {
        id: 2,
        topic_id: 2,
        topic_slug: 'pengalamatan-ip',
        author_id: 2,
        title: 'Cara cepat mengingat angka 254 host aktif pada subnet /24',
        body: 'Tips singkat dariku: total kombinasi 8 bit terakhir itu 256 (0 sampai 255), tinggal kurangi alamat Network (.0) dan Broadcast (.255). Semoga membantu!',
        is_anonymous: false,
        ethics_confirmed: true,
        status: 'active',
        created_at: isoAgo(90),
      },
    ],
    forum_replies: [
      {
        id: 1,
        thread_id: 1,
        author_id: 2,
        body: 'Bayangkan Switch itu seperti persimpangan di dalam satu komplek sekolah (LAN). Untuk keluar ke jalan raya kota (Internet/WAN), tetap perlu gerbang utama yaitu Router (Default Gateway) yang mengatur alamat IP dan NAT.',
        is_anonymous: false,
        ethics_confirmed: true,
        is_peer_helper_badge: true,
        status: 'active',
        created_at: isoAgo(140),
      },
    ],
    forum_reports: [
      {
        id: 1,
        target_type: 'thread',
        target_id: 1,
        reporter_id: 3,
        reason: 'Contoh tiket simulasi moderasi untuk memastikan guru bisa meninjau pesan anonim.',
        status: 'pending',
        reviewed_by: null,
        created_at: isoAgo(40),
      },
    ],
    anonymous_audit_logs: [],
    screen_break_logs: [],
    next_ids: {
      attempt: 100,
      hint: 100,
      escalation: 2,
      thread: 3,
      reply: 2,
      report: 2,
      audit: 1,
      break_log: 1,
    },
  };
}

class LocalStorageAdapter {
  constructor() {
    this.memoryFallback = null;
    this.topicsCache = null;
    this.questionsCache = null;
    this.empathyCache = null;
  }

  _read() {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) return JSON.parse(raw);
    } catch (_) {
      if (this.memoryFallback) return this.memoryFallback;
    }
    const seed = createInitialDb();
    this._write(seed);
    return seed;
  }

  _write(db) {
    this.memoryFallback = db;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
    } catch (_) {
      // Abaikan jika storage diblokir (mode privat ketat)
    }
  }

  async loadTopics() {
    if (!this.topicsCache) {
      const res = await fetch('./data/topics.json');
      this.topicsCache = await res.json();
    }
    return this.topicsCache.topics;
  }

  async loadQuestions() {
    if (!this.questionsCache) {
      const res = await fetch('./data/questions.json');
      this.questionsCache = await res.json();
    }
    return this.questionsCache;
  }

  async loadEmpathyMessages() {
    if (!this.empathyCache) {
      const res = await fetch('./data/empathy_messages.json');
      this.empathyCache = await res.json();
    }
    return this.empathyCache;
  }

  async pickEmpathyMessage(context) {
    const bank = await this.loadEmpathyMessages();
    const list = bank[context] || bank.two_wrong || ['Tetap semangat belajar!'];
    return list[Math.floor(Math.random() * list.length)];
  }

  resetDemoData() {
    const seed = createInitialDb();
    this._write(seed);
    return seed;
  }

  getDbSnapshot() {
    return this._read();
  }

  getActiveRole() {
    return this._read().active_role || 'siswa';
  }

  setActiveRole(role) {
    const db = this._read();
    db.active_role = role === 'guru' ? 'guru' : 'siswa';
    this._write(db);
    return db.active_role;
  }

  getCurrentUser() {
    const db = this._read();
    return db.users.find((u) => u.id === db.active_user_id) || db.users[0];
  }

  getSettings() {
    return this._read().settings;
  }

  updateSettings(patch) {
    const db = this._read();
    db.settings = { ...db.settings, ...patch };
    this._write(db);
    return db.settings;
  }

  updateUserPreferences({ font_scale, theme_mode, is_peer_mentor_opt_in }) {
    const db = this._read();
    const user = db.users.find((u) => u.id === db.active_user_id);
    if (!user) return null;
    if (font_scale) user.font_scale = font_scale;
    if (theme_mode) user.theme_mode = theme_mode;
    if (typeof is_peer_mentor_opt_in === 'boolean') {
      user.is_peer_mentor_opt_in = is_peer_mentor_opt_in;
    }
    this._write(db);
    return user;
  }

  getUserPreferences() {
    const u = this.getCurrentUser();
    return {
      font_scale: u.font_scale || 'md',
      theme_mode: u.theme_mode || 'light',
      is_peer_mentor_opt_in: Boolean(u.is_peer_mentor_opt_in),
    };
  }

  getLastTopicSlug() {
    return this._read().settings.last_topic_slug || 'topologi-jaringan';
  }

  setLastTopicSlug(slug) {
    const db = this._read();
    db.settings.last_topic_slug = slug;
    this._write(db);
  }

  getTopicState(topicSlug, userId = null) {
    const db = this._read();
    const uid = userId || db.active_user_id;
    let st = db.student_topic_state.find((s) => s.user_id === uid && s.topic_slug === topicSlug);
    if (!st) {
      const topicIdMap = {
        'topologi-jaringan': 1,
        'model-osi-tcpip': 2,
        'pengalamatan-ip': 3,
        'media-transmisi': 4,
        'protokol-layanan': 5,
        'keamanan-troubleshooting': 6,
      };
      st = {
        user_id: uid,
        topic_id: topicIdMap[topicSlug] || 1,
        topic_slug: topicSlug,
        diagnostic_completed: false,
        preferred_format: 'text',
        current_pathway: 'dasar',
        last_two_avg_score: 0,
        last_hint_independence: 100,
        material_completion_pct: 0,
        latest_composite_score: 0,
        retry_cycle_count: 0,
        updated_at: new Date().toISOString(),
      };
      db.student_topic_state.push(st);
      this._write(db);
    }
    return st;
  }

  hasCompletedAnyDiagnostic(userId = null) {
    const db = this._read();
    const uid = userId || db.active_user_id;
    return db.student_topic_state.some((s) => s.user_id === uid && s.diagnostic_completed);
  }

  completeDiagnostic(preferredFormat = 'text', score = 0) {
    const db = this._read();
    const uid = db.active_user_id;
    const now = new Date().toISOString();
    const slugs = [
      'topologi-jaringan',
      'model-osi-tcpip',
      'pengalamatan-ip',
      'media-transmisi',
      'protokol-layanan',
      'keamanan-troubleshooting',
    ];
    slugs.forEach((slug, idx) => {
      let st = db.student_topic_state.find((s) => s.user_id === uid && s.topic_slug === slug);
      if (!st) {
        st = {
          user_id: uid,
          topic_id: idx + 1,
          topic_slug: slug,
          diagnostic_completed: true,
          preferred_format: preferredFormat,
          current_pathway: score >= 80 ? 'menengah' : 'dasar',
          last_two_avg_score: idx === 0 ? score : 0,
          last_hint_independence: 100,
          material_completion_pct: 0,
          latest_composite_score: 0,
          retry_cycle_count: 0,
          updated_at: now,
        };
        db.student_topic_state.push(st);
      } else {
        st.diagnostic_completed = true;
        st.preferred_format = preferredFormat;
        if (idx === 0 && st.last_two_avg_score === 0) {
          st.last_two_avg_score = score;
          st.current_pathway = score >= 80 ? 'menengah' : 'dasar';
        }
        st.updated_at = now;
      }
    });
    this._write(db);
    return this.getTopicState('topologi-jaringan', uid);
  }

  // Material progress & heartbeat
  getMaterialProgressList(userId = null) {
    const db = this._read();
    const uid = userId || db.active_user_id;
    return db.material_progress.filter((m) => m.user_id === uid);
  }

  async updateMaterialHeartbeat(materialId, topicSlug, addSeconds = 0, markCompleted = null) {
    const topics = await this.loadTopics();
    const topic = topics.find((t) => t.slug === topicSlug);
    if (!topic) return 0;

    const db = this._read();
    const uid = db.active_user_id;
    let rec = db.material_progress.find((m) => m.user_id === uid && m.material_id === materialId);
    if (!rec) {
      rec = {
        user_id: uid,
        topic_slug: topicSlug,
        material_id: materialId,
        is_completed: false,
        active_seconds: 0,
        completed_at: null,
      };
      db.material_progress.push(rec);
    }
    rec.active_seconds += Math.max(0, Number(addSeconds) || 0);
    if (markCompleted === true && !rec.is_completed) {
      rec.is_completed = true;
      rec.completed_at = new Date().toISOString();
    } else if (markCompleted === false) {
      rec.is_completed = false;
      rec.completed_at = null;
    }

    const requiredIds = topic.materials.filter((m) => m.is_required).map((m) => m.id);
    const doneCount = requiredIds.filter((id) =>
      db.material_progress.some((p) => p.user_id === uid && p.material_id === id && p.is_completed)
    ).length;
    const pct = requiredIds.length > 0 ? Math.round((doneCount / requiredIds.length) * 100) : 100;

    const st = db.student_topic_state.find((s) => s.user_id === uid && s.topic_slug === topicSlug)
      || (() => {
        const obj = {
          user_id: uid,
          topic_id: topic.id,
          topic_slug: topicSlug,
          diagnostic_completed: false,
          preferred_format: 'text',
          current_pathway: 'dasar',
          last_two_avg_score: 0,
          last_hint_independence: 100,
          material_completion_pct: 0,
          latest_composite_score: 0,
          retry_cycle_count: 0,
          updated_at: new Date().toISOString(),
        };
        db.student_topic_state.push(obj);
        return obj;
      })();

    st.material_completion_pct = pct;
    if (st.last_two_avg_score > 0 || db.attempts.some((a) => a.user_id === uid && a.topic_slug === topicSlug && a.attempt_type !== 'diagnostic')) {
      const lastScores = this._getLastTwoScores(db, uid, topicSlug);
      const lastPractice = [...db.attempts]
        .reverse()
        .find((a) => a.user_id === uid && a.topic_slug === topicSlug && a.attempt_type !== 'diagnostic' && a.score_final !== null);
      const hintsUsed = lastPractice ? lastPractice.effective_hints_used : 0;
      const evalRes = evaluatePathway(lastScores, hintsUsed, pct);
      st.latest_composite_score = evalRes.composite;
      st.last_hint_independence = evalRes.H;
      st.current_pathway = evalRes.pathway;
    }
    st.updated_at = new Date().toISOString();
    this._write(db);
    return { rec, materialPct: pct };
  }

  _getLastTwoScores(db, uid, topicSlug) {
    const scored = db.attempts
      .filter(
        (a) =>
          a.user_id === uid &&
          a.topic_slug === topicSlug &&
          (a.attempt_type === 'practice' || (a.attempt_type === 'evaluation' && a.grading_status === 'verified')) &&
          a.score_final !== null
      )
      .slice(-2)
      .map((a) => Number(a.score_final));
    return scored.length > 0 ? scored : [0];
  }

  // Practice attempt & hints
  recordPracticeAttempt({ topicId, topicSlug, scoreRaw, hintEvents = [], answers = [], failedAfterHint2 = false }) {
    const db = this._read();
    const uid = db.active_user_id;
    const countAuto = db.settings.count_auto_hints_as_penalty !== false;
    const totalHintsUsed = new Set(hintEvents.map((h) => `${h.questionId}:${h.level}`)).size;
    const totalAutoHints = hintEvents.filter((h) => h.isAutoTriggered).length;
    const effectiveHints = countEffectiveHints(hintEvents, countAuto);

    const attemptId = db.next_ids.attempt++;
    const now = new Date().toISOString();

    const attempt = {
      id: attemptId,
      user_id: uid,
      topic_id: topicId,
      topic_slug: topicSlug,
      attempt_type: 'practice',
      score_raw: Number(scoreRaw),
      score_final: Number(scoreRaw),
      total_hints_used: totalHintsUsed,
      total_auto_hints: totalAutoHints,
      effective_hints_used: effectiveHints,
      hint_independence_score: 100,
      grading_status: 'auto_graded',
      answers,
      hint_events: hintEvents,
      started_at: now,
      submitted_at: now,
    };
    db.attempts.push(attempt);

    for (const h of hintEvents) {
      db.hint_events.push({ id: db.next_ids.hint++, attempt_id: attemptId, ...h, opened_at: now });
    }

    let st = db.student_topic_state.find((s) => s.user_id === uid && s.topic_slug === topicSlug);
    if (!st) {
      st = {
        user_id: uid,
        topic_id: topicId,
        topic_slug: topicSlug,
        diagnostic_completed: false,
        preferred_format: 'text',
        current_pathway: 'dasar',
        last_two_avg_score: 0,
        last_hint_independence: 100,
        material_completion_pct: 0,
        latest_composite_score: 0,
        retry_cycle_count: 0,
        updated_at: now,
      };
      db.student_topic_state.push(st);
    }

    const lastScores = this._getLastTwoScores(db, uid, topicSlug);
    const evalRes = evaluatePathway(lastScores, effectiveHints, st.material_completion_pct);
    attempt.hint_independence_score = evalRes.H;

    st.last_two_avg_score = evalRes.L;
    st.last_hint_independence = evalRes.H;
    st.latest_composite_score = evalRes.composite;
    st.current_pathway = evalRes.pathway;

    // Edge Case #2: Reset retry_cycle_count ke 0 bila lulus sesi latihan
    if (!failedAfterHint2 && scoreRaw >= 60) {
      st.retry_cycle_count = 0;
    }
    st.updated_at = now;
    this._write(db);
    return { attempt, state: st, evaluation: evalRes };
  }

  registerFailedAfterHint2(topicId, topicSlug, topicTitle, triggerAttemptId = null) {
    const db = this._read();
    const uid = db.active_user_id;
    const user = db.users.find((u) => u.id === uid);
    const now = new Date().toISOString();

    let st = db.student_topic_state.find((s) => s.user_id === uid && s.topic_slug === topicSlug);
    if (!st) {
      st = {
        user_id: uid,
        topic_id: topicId,
        topic_slug: topicSlug,
        diagnostic_completed: false,
        preferred_format: 'text',
        current_pathway: 'dasar',
        last_two_avg_score: 0,
        last_hint_independence: 0,
        material_completion_pct: 0,
        latest_composite_score: 0,
        retry_cycle_count: 0,
        updated_at: now,
      };
      db.student_topic_state.push(st);
    }

    if (st.retry_cycle_count >= 2) {
      // Eskalasi ke Guru!
      const alreadyOpen = db.teacher_escalations.find(
        (e) => e.user_id === uid && e.topic_slug === topicSlug && e.status !== 'resolved'
      );
      if (alreadyOpen) {
        return { action: 'escalated', escalation: alreadyOpen, retry_cycle_count: st.retry_cycle_count };
      }
      const esc = {
        id: db.next_ids.escalation++,
        user_id: uid,
        student_name: user ? user.display_name : 'Siswa',
        topic_id: topicId,
        topic_slug: topicSlug,
        topic_title: topicTitle,
        trigger_attempt_id: triggerAttemptId,
        retry_cycle_at_trigger: st.retry_cycle_count,
        reason: `Membutuhkan pendampingan langsung setelah ${st.retry_cycle_count} siklus ulang & Hint 2 pada topik ${topicTitle}.`,
        status: 'open',
        assigned_teacher_id: 99,
        teacher_resolution_note: '',
        created_at: now,
        resolved_at: null,
      };
      db.teacher_escalations.unshift(esc);
      st.updated_at = now;
      this._write(db);
      return { action: 'escalated', escalation: esc, retry_cycle_count: st.retry_cycle_count };
    }

    st.retry_cycle_count += 1;
    st.updated_at = now;
    this._write(db);
    return { action: 'retry_social', retry_cycle_count: st.retry_cycle_count };
  }

  // Evaluasi Hibrida (Topologi + Uraian + Kotak Sumber)
  submitHybridEvaluation({
    topicId,
    topicSlug,
    topologyEdges,
    topologyValidation,
    essayText,
    sourceCitation,
    keywordCheck,
    hintEvents = [],
  }) {
    const db = this._read();
    const uid = db.active_user_id;
    const user = db.users.find((u) => u.id === uid);
    const now = new Date().toISOString();
    const countAuto = db.settings.count_auto_hints_as_penalty !== false;
    const effectiveHints = countEffectiveHints(hintEvents, countAuto);

    const provisionalScore = Math.round(topologyValidation.score * 0.55 + keywordCheck.keywordScore * 0.45);
    const attemptId = db.next_ids.attempt++;

    const attempt = {
      id: attemptId,
      user_id: uid,
      student_name: user ? user.display_name : 'Siswa',
      topic_id: topicId,
      topic_slug: topicSlug,
      attempt_type: 'evaluation',
      score_raw: provisionalScore,
      score_final: null, // Menunggu verifikasi guru
      total_hints_used: new Set(hintEvents.map((h) => `${h.questionId}:${h.level}`)).size,
      total_auto_hints: hintEvents.filter((h) => h.isAutoTriggered).length,
      effective_hints_used: effectiveHints,
      hint_independence_score: null,
      grading_status: 'pending_teacher',
      topology_edges: topologyEdges,
      topology_validation: topologyValidation,
      essay_text: essayText,
      source_citation_text: sourceCitation,
      keyword_check: keywordCheck,
      teacher_score: null,
      teacher_note: '',
      verified_by: null,
      verified_at: null,
      started_at: now,
      submitted_at: now,
    };

    db.attempts.unshift(attempt);
    this._write(db);
    return attempt;
  }

  getAttempts(userId = null) {
    const db = this._read();
    const uid = userId || db.active_user_id;
    return db.attempts.filter((a) => a.user_id === uid);
  }

  getAllTopicStatesForUser(userId = null) {
    const db = this._read();
    const uid = userId || db.active_user_id;
    return db.student_topic_state.filter((s) => s.user_id === uid);
  }

  isEligibleForPeerMentor(userId = null) {
    return this.getAllTopicStatesForUser(userId).some((s) => s.current_pathway === 'lanjutan');
  }

  getPeerMentors(topicSlug = null) {
    const db = this._read();
    return db.users
      .filter((u) => {
        if (u.role !== 'siswa' || !u.is_peer_mentor_opt_in) return false;
        if (!topicSlug) return true;
        const hasAdvanced = db.student_topic_state.some(
          (s) => s.user_id === u.id && s.topic_slug === topicSlug && s.current_pathway === 'lanjutan'
        );
        const listed = Array.isArray(u.mentor_topics) && u.mentor_topics.includes(topicSlug);
        return hasAdvanced || listed;
      })
      .slice(0, 3)
      .map((u) => ({
        id: u.id,
        display_name: u.display_name,
        class_name: u.class_name,
        mentor_note: u.mentor_note || 'Siap berdiskusi santai seputar topik ini.',
      }));
  }

  // Forum Aman & Privasi Anonim (Edge Case #5)
  hasConfirmedEthics() {
    const db = this._read();
    return Boolean(db.settings.ethics_confirmed_by_user?.[db.active_user_id]);
  }

  confirmEthics() {
    const db = this._read();
    if (!db.settings.ethics_confirmed_by_user) db.settings.ethics_confirmed_by_user = {};
    db.settings.ethics_confirmed_by_user[db.active_user_id] = true;
    this._write(db);
  }

  _maskAuthorForRole(authorId, isAnonymous, viewerRole, db) {
    const author = db.users.find((u) => u.id === authorId);
    // Penting: Saat peran siswa & pesan anonim, author_id dan display_name TIDAK dikirim ke UI!
    if (isAnonymous && viewerRole !== 'guru') {
      return {
        author_label: 'Anonim',
        is_anonymous: true,
        is_guru: false,
      };
    }
    return {
      author_label: author ? author.display_name : 'Pengguna',
      is_anonymous: Boolean(isAnonymous),
      is_guru: author ? author.role === 'guru' : false,
    };
  }

  getForumThreads({ topicSlug = 'all', query = '', includeHidden = false } = {}) {
    const db = this._read();
    const viewerRole = db.active_role || 'siswa';
    const q = String(query).trim().toLowerCase();

    return db.forum_threads
      .filter((t) => (includeHidden && viewerRole === 'guru' ? true : t.status !== 'hidden'))
      .filter((t) => (topicSlug === 'all' ? true : t.topic_slug === topicSlug))
      .filter((t) => {
        if (!q) return true;
        return t.title.toLowerCase().includes(q) || t.body.toLowerCase().includes(q);
      })
      .map((t) => {
        const masked = this._maskAuthorForRole(t.author_id, t.is_anonymous, viewerRole, db);
        const replies = db.forum_replies
          .filter((r) => r.thread_id === t.id && (includeHidden && viewerRole === 'guru' ? true : r.status !== 'hidden'))
          .map((r) => {
            const rm = this._maskAuthorForRole(r.author_id, r.is_anonymous, viewerRole, db);
            return {
              id: r.id,
              thread_id: r.thread_id,
              body: r.body,
              is_peer_helper_badge: Boolean(r.is_peer_helper_badge),
              status: r.status,
              created_at: r.created_at,
              // Pada tampilan siswa anonim, tidak pernah sertakan author_id!
              author_label: rm.is_anonymous && viewerRole !== 'guru' ? 'Anonim' : rm.author_label,
              is_anonymous: rm.is_anonymous,
              is_guru: rm.is_guru,
            };
          });

        return {
          id: t.id,
          topic_id: t.topic_id,
          topic_slug: t.topic_slug,
          title: t.title,
          body: t.body,
          status: t.status,
          created_at: t.created_at,
          author_label: masked.is_anonymous && viewerRole !== 'guru' ? 'Anonim' : masked.author_label,
          is_anonymous: masked.is_anonymous,
          is_guru: masked.is_guru,
          replies,
        };
      });
  }

  createForumThread({ topicId, topicSlug, title, body, isAnonymous, ethicsConfirmed }) {
    if (!ethicsConfirmed) throw new Error('Wajib menyetujui Panduan Etika Diskusi terlebih dahulu.');
    const db = this._read();
    const uid = db.active_role === 'guru' ? 99 : db.active_user_id;
    const thread = {
      id: db.next_ids.thread++,
      topic_id: topicId,
      topic_slug: topicSlug,
      author_id: uid,
      title: String(title).trim(),
      body: String(body).trim(),
      is_anonymous: Boolean(isAnonymous),
      ethics_confirmed: true,
      status: 'active',
      created_at: new Date().toISOString(),
    };
    db.forum_threads.unshift(thread);
    if (!db.settings.ethics_confirmed_by_user) db.settings.ethics_confirmed_by_user = {};
    db.settings.ethics_confirmed_by_user[db.active_user_id] = true;
    this._write(db);
    // Return payload sudah disamarkan untuk siswa
    return {
      id: thread.id,
      title: thread.title,
      author_label: thread.is_anonymous && db.active_role !== 'guru' ? 'Anonim' : this.getCurrentUser().display_name,
      is_anonymous: thread.is_anonymous,
    };
  }

  createForumReply({ threadId, body, isAnonymous, ethicsConfirmed }) {
    if (!ethicsConfirmed) throw new Error('Wajib menyetujui Panduan Etika Diskusi terlebih dahulu.');
    const db = this._read();
    const isGuru = db.active_role === 'guru';
    const uid = isGuru ? 99 : db.active_user_id;
    const isPeerHelper = !isGuru && !isAnonymous && this.isEligibleForPeerMentor(uid);

    const reply = {
      id: db.next_ids.reply++,
      thread_id: Number(threadId),
      author_id: uid,
      body: String(body).trim(),
      is_anonymous: Boolean(isAnonymous),
      ethics_confirmed: true,
      is_peer_helper_badge: isPeerHelper,
      status: 'active',
      created_at: new Date().toISOString(),
    };
    db.forum_replies.push(reply);
    this._write(db);
    return reply;
  }

  reportForumItem({ targetType, targetId, reason }) {
    const db = this._read();
    const rep = {
      id: db.next_ids.report++,
      target_type: targetType,
      target_id: Number(targetId),
      reporter_id: db.active_user_id,
      reason: String(reason).trim(),
      status: 'pending',
      reviewed_by: null,
      created_at: new Date().toISOString(),
    };
    db.forum_reports.unshift(rep);
    this._write(db);
    return rep;
  }

  // Screen break logs
  logBreakAction(actionTaken) {
    const db = this._read();
    db.screen_break_logs.unshift({
      id: db.next_ids.break_log++,
      user_id: db.active_user_id,
      action_taken: actionTaken, // 'taken_break' | 'snoozed' | 'dismissed'
      triggered_at: new Date().toISOString(),
    });
    this._write(db);
  }

  getBreakLogs(userId = null) {
    const db = this._read();
    const uid = userId || db.active_user_id;
    return db.screen_break_logs.filter((l) => l.user_id === uid);
  }

  // Teacher Dashboard Operations
  getTeacherDashboardData() {
    const db = this._read();
    const escalations = db.teacher_escalations.map((e) => {
      const stu = db.users.find((u) => u.id === e.user_id);
      return {
        ...e,
        student_name: e.student_name || (stu ? stu.display_name : 'Siswa'),
      };
    });

    const pendingEvaluations = db.attempts
      .filter((a) => a.attempt_type === 'evaluation')
      .map((a) => {
        const stu = db.users.find((u) => u.id === a.user_id);
        return {
          ...a,
          student_name: a.student_name || (stu ? stu.display_name : 'Siswa'),
        };
      });

    const reports = db.forum_reports.map((r) => {
      const reporter = db.users.find((u) => u.id === r.reporter_id);
      let target = null;
      if (r.target_type === 'thread') {
        target = db.forum_threads.find((t) => t.id === r.target_id);
      } else {
        target = db.forum_replies.find((x) => x.id === r.target_id);
      }
      return {
        ...r,
        reporter_name: reporter ? reporter.display_name : 'Siswa',
        target_status: target ? target.status : 'unknown',
        target_is_anonymous: target ? Boolean(target.is_anonymous) : false,
        target_excerpt: target ? (target.title || target.body).slice(0, 120) : '(pesan tidak ditemukan)',
      };
    });

    const pathwayCounts = { dasar: 0, menengah: 0, lanjutan: 0 };
    db.student_topic_state
      .filter((s) => s.topic_slug === 'topologi-jaringan')
      .forEach((s) => {
        pathwayCounts[s.current_pathway] = (pathwayCounts[s.current_pathway] || 0) + 1;
      });

    return {
      escalations,
      pendingEvaluations,
      reports,
      auditLogs: db.anonymous_audit_logs,
      pathwayCounts,
      settings: db.settings,
    };
  }

  scheduleEscalation(id, note = '') {
    const db = this._read();
    const esc = db.teacher_escalations.find((e) => e.id === Number(id));
    if (!esc) return null;
    esc.status = 'scheduled';
    esc.teacher_resolution_note = note || 'Dijadwalkan pendampingan singkat di ruang lab setelah pelajaran.';
    this._write(db);
    return esc;
  }

  resolveEscalation(id, note = '') {
    const db = this._read();
    const esc = db.teacher_escalations.find((e) => e.id === Number(id));
    if (!esc) return null;
    esc.status = 'resolved';
    esc.teacher_resolution_note = note || 'Pendampingan selesai; siswa siap mencoba ulang.';
    esc.resolved_at = new Date().toISOString();
    // Edge Case #2: reset retry_cycle_count = 0 saat guru menandai tiket resolved
    const st = db.student_topic_state.find((s) => s.user_id === esc.user_id && s.topic_slug === esc.topic_slug);
    if (st) {
      st.retry_cycle_count = 0;
      st.updated_at = esc.resolved_at;
    }
    this._write(db);
    return esc;
  }

  verifyEvaluationAttempt(attemptId, teacherScore, teacherNote = '') {
    const db = this._read();
    const att = db.attempts.find((a) => a.id === Number(attemptId));
    if (!att) return null;
    const score = Math.max(0, Math.min(100, Number(teacherScore) || 0));
    att.teacher_score = score;
    att.score_final = score;
    att.teacher_note = String(teacherNote).trim();
    att.grading_status = 'verified';
    att.verified_by = 99;
    att.verified_at = new Date().toISOString();

    const st = db.student_topic_state.find((s) => s.user_id === att.user_id && s.topic_slug === att.topic_slug);
    if (st) {
      const lastScores = this._getLastTwoScores(db, att.user_id, att.topic_slug);
      const evalRes = evaluatePathway(lastScores, att.effective_hints_used || 0, st.material_completion_pct);
      att.hint_independence_score = evalRes.H;
      st.last_two_avg_score = evalRes.L;
      st.last_hint_independence = evalRes.H;
      st.latest_composite_score = evalRes.composite;
      st.current_pathway = evalRes.pathway;
      if (score >= 60) st.retry_cycle_count = 0;
      st.updated_at = att.verified_at;
    }
    this._write(db);
    return att;
  }

  moderateReport(reportId, action) {
    const db = this._read();
    const rep = db.forum_reports.find((r) => r.id === Number(reportId));
    if (!rep) return null;
    rep.reviewed_by = 99;
    if (action === 'hide') {
      rep.status = 'reviewed';
      const list = rep.target_type === 'thread' ? db.forum_threads : db.forum_replies;
      const item = list.find((x) => x.id === rep.target_id);
      if (item) item.status = 'hidden';
    } else if (action === 'restore') {
      rep.status = 'reviewed';
      const list = rep.target_type === 'thread' ? db.forum_threads : db.forum_replies;
      const item = list.find((x) => x.id === rep.target_id);
      if (item) item.status = 'active';
    } else {
      rep.status = 'dismissed';
    }
    this._write(db);
    return rep;
  }

  revealAnonymousIdentity({ targetType, targetId, reason }) {
    const cleanReason = String(reason || '').trim();
    if (cleanReason.length < 5) {
      throw new Error('Wajib mencantumkan alasan jelas (minimal 5 karakter) sebelum membuka identitas anonim.');
    }
    const db = this._read();
    const list = targetType === 'thread' ? db.forum_threads : db.forum_replies;
    const item = list.find((x) => x.id === Number(targetId));
    if (!item) throw new Error('Pesan tidak ditemukan.');
    const author = db.users.find((u) => u.id === item.author_id);

    const logEntry = {
      id: db.next_ids.audit++,
      teacher_id: 99,
      teacher_name: 'Bapak Hendra Wijaya, S.Kom.',
      target_type: targetType,
      target_id: Number(targetId),
      revealed_author: author ? `${author.display_name} (${author.username})` : `User #${item.author_id}`,
      reason: cleanReason,
      viewed_at: new Date().toISOString(),
    };
    db.anonymous_audit_logs.unshift(logEntry);
    this._write(db);
    return logEntry;
  }

  getMyEscalations(userId = null) {
    const db = this._read();
    const uid = userId || db.active_user_id;
    return db.teacher_escalations.filter((e) => e.user_id === uid);
  }
}

export const store = new LocalStorageAdapter();
