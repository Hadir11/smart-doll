// Types fidèles aux réponses réelles du backend FastAPI (noms de champs en snake_case, comme l'API).
// Les dates sont des chaînes ISO en UTC (« 2026-11-29T10:00:00+00:00 »).

export interface Child {
  id: number;
  parent_id: number;
  name: string;
  age: number | null;
  doll_id: string;
}
export interface ChildInput {
  name: string;
  age: number | null;
  doll_id: string;
}

/** Compte du parent connecté (GET /me). `avatar` est une petite image JPEG en « data URL ». */
export interface Parent {
  id: number;
  email: string;
  name: string | null;
  phone: string | null;
  avatar: string | null;
  created_at: string | null;
  /** Nom donné à la poupée ; null = pas de nom (l'application affiche « Smart Doll »). */
  doll_name: string | null;
  /** Vrai une fois que le parent a vu la fenêtre « Nommer la poupée » (nom choisi ou ignoré). */
  doll_name_asked: boolean;
}

export interface Topic {
  id: number;
  parent_id: number;
  child_id: number;   // une leçon appartient à UN enfant
  title: string;
  subject: string | null;
  content: string | null;
  active: boolean;
}
export interface TopicInput {
  child_id?: number;  // obligatoire à la création ; ignoré à la modification (la leçon reste à son enfant)
  title: string;
  subject: string | null;
  content: string;
  active: boolean;
}

/** Ligne de GET /sessions?child_id= (« topic » est le TITRE de la leçon). */
export interface SessionSummary {
  id: number;
  started_at: string;
  ended_at: string | null; // null = leçon en cours
  topic: string;
  questions: number;
  correct: number;
}

export interface SessionInfo {
  id: number;
  started_at: string;
  ended_at: string | null;
  topic: string;
  child: string;
}

export interface Message {
  role: 'doll' | 'child';
  text: string | null;
  created_at: string;
}

export interface Attempt {
  question: string | null;
  child_answer: string | null;
  is_correct: boolean | null;
  difficulty: number | null; // niveau 1 à 3
  created_at: string;
}

export interface SessionDetail {
  session: SessionInfo;
  messages: Message[];
  attempts: Attempt[];
}

export interface Progress {
  topic_id: number;
  title: string;
  total: number;
  correct: number;
  level: 1 | 2 | 3;
  percent: number | null; // null = pas encore pratiqué
  advice: string;         // texte fourni par le backend
}

export interface CurrentSession {
  id: number;
  child_id: number;
  child_name: string;
  topic_id: number;
  topic_title: string;
  question_number: number;
}

export interface DollStatus {
  online: boolean;
  last_seen: string | null;
  busy: boolean;
  session: CurrentSession | null;
}

export interface TokenResponse {
  token: string;
}
