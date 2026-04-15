/**
 * Constantes métier partagées par les modèles.
 * Centralisées ici pour éviter les magic strings dans tout le code.
 */

export const ROLES = Object.freeze({
  APPRENANT: 'apprenant',
  MANAGER: 'manager',
  ADMIN: 'admin',
});

export const ROLE_VALUES = Object.values(ROLES);

export const DOMAINES = Object.freeze({
  HYDRAULIQUE: 'hydraulique',
  ELECTRIQUE: 'electrique',
  PNEUMATIQUE: 'pneumatique',
  MECANIQUE: 'mecanique',
  AUTOMATISME: 'automatisme',
  SECURITE: 'securite',
});

export const DOMAINE_VALUES = Object.values(DOMAINES);

export const NIVEAUX = Object.freeze({
  DEBUTANT: 'debutant',
  INTERMEDIAIRE: 'intermediaire',
  AVANCE: 'avance',
  EXPERT: 'expert',
});

export const NIVEAU_VALUES = Object.values(NIVEAUX);

export const CONTENT_TYPES = Object.freeze({
  VIDEO: 'video',
  PDF: 'pdf',
  HTML: 'html',
  QUIZ: 'quiz',
});

export const CONTENT_TYPE_VALUES = Object.values(CONTENT_TYPES);
