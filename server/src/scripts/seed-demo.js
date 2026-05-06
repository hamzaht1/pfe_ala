/**
 * Seed démo riche — peuple la base avec des données réalistes pour tester
 * insights/radar/gap/recommandations/analytics/charts.
 *
 * Usage : npm run seed:demo
 *
 * Génère :
 *   - 10 users (1 admin, 1 manager, 8 apprenants avec profils variés)
 *   - 6 cours (un par domaine), 12 modules, ~70 questions
 *   - ~120 quiz sessions réparties sur 30 derniers jours
 *   - ~600 réponses (Answer) avec mix correct/incorrect réaliste
 *   - Progress (in_progress + completed)
 *   - ReviewSchedule avec quelques révisions dues aujourd'hui
 *   - Notifications non lues
 */
import dotenv from 'dotenv';
import mongoose from 'mongoose';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.resolve(__dirname, '../../../.env') });

import { connectDB, disconnectDB } from '../config/db.js';
import logger from '../config/logger.js';
import {
  Answer,
  CONTENT_TYPES,
  ContentItem,
  Course,
  DOMAINES,
  Module,
  NIVEAUX,
  Notification,
  Progress,
  Question,
  QuizSession,
  ReviewSchedule,
  ROLES,
  Team,
  User,
} from '../models/index.js';

// =========================================================
// Helpers RNG (reproductible si on veut, mais Math.random ok ici)
// =========================================================
const rand = (min, max) => Math.random() * (max - min) + min;
const randInt = (min, max) => Math.floor(rand(min, max + 1));
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const sample = (arr, n) => {
  const copy = [...arr];
  const out = [];
  for (let i = 0; i < n && copy.length > 0; i += 1) {
    const idx = Math.floor(Math.random() * copy.length);
    out.push(copy.splice(idx, 1)[0]);
  }
  return out;
};
const daysAgo = (n) => {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return d;
};

// =========================================================
// 1. Reset
// =========================================================
async function resetAll() {
  const cols = [
    User, Team, Course, Module, ContentItem,
    Question, QuizSession, Answer, Progress,
    ReviewSchedule, Notification,
  ];
  for (const Model of cols) {
    await Model.deleteMany({});
  }
  logger.warn('=== Toutes collections vidées ===');
}

// =========================================================
// 2. Users + Team
// =========================================================
const APPRENANTS = [
  { firstName: 'Ahmed', lastName: 'Bensaïd', email: 'ahmed.bensaid@pfe.local', jobTitle: 'Technicien N2', department: 'Maintenance', strongDomains: ['hydraulique', 'mecanique'], weakDomains: ['automatisme'] },
  { firstName: 'Laura', lastName: 'Martin', email: 'laura.martin@pfe.local', jobTitle: 'Technicien N1', department: 'Maintenance', strongDomains: ['electrique'], weakDomains: ['hydraulique', 'pneumatique'] },
  { firstName: 'Karim', lastName: 'El Idrissi', email: 'karim.elidrissi@pfe.local', jobTitle: 'Chef d\'atelier', department: 'Production', strongDomains: ['mecanique', 'securite', 'pneumatique'], weakDomains: [] },
  { firstName: 'Sophie', lastName: 'Lefebvre', email: 'sophie.lefebvre@pfe.local', jobTitle: 'Technicien N3', department: 'Maintenance', strongDomains: ['electrique', 'automatisme'], weakDomains: ['mecanique'] },
  { firstName: 'Mohamed', lastName: 'Tazi', email: 'mohamed.tazi@pfe.local', jobTitle: 'Apprenti', department: 'Maintenance', strongDomains: [], weakDomains: ['hydraulique', 'electrique', 'automatisme'] },
  { firstName: 'Julie', lastName: 'Rousseau', email: 'julie.rousseau@pfe.local', jobTitle: 'Technicien N2', department: 'Production', strongDomains: ['pneumatique', 'securite'], weakDomains: ['electrique'] },
  { firstName: 'Yann', lastName: 'Bernard', email: 'yann.bernard@pfe.local', jobTitle: 'Technicien sénior', department: 'Maintenance', strongDomains: ['hydraulique', 'pneumatique', 'mecanique', 'electrique'], weakDomains: [] },
  { firstName: 'Fatima', lastName: 'Alaoui', email: 'fatima.alaoui@pfe.local', jobTitle: 'Apprenti', department: 'Sécurité', strongDomains: ['securite'], weakDomains: ['mecanique', 'automatisme'] },
];

async function seedUsers() {
  const admin = await User.create({
    email: 'admin@pfe.local',
    passwordHash: 'Admin123!',
    firstName: 'Admin',
    lastName: 'Système',
    role: ROLES.ADMIN,
    jobTitle: 'Responsable plateforme',
    department: 'IT',
  });

  const manager = await User.create({
    email: 'manager@pfe.local',
    passwordHash: 'Manager123!',
    firstName: 'Sophie',
    lastName: 'Durand',
    role: ROLES.MANAGER,
    jobTitle: 'Chef d\'équipe maintenance',
    department: 'Maintenance industrielle',
  });

  const team = await Team.create({
    name: 'Équipe maintenance Usine A',
    description: 'Techniciens — site Nord',
    manager: manager._id,
    site: 'Usine A',
  });

  // 8 apprenants
  const apprenants = [];
  for (const a of APPRENANTS) {
    const u = await User.create({
      email: a.email,
      passwordHash: 'Tech123!',
      firstName: a.firstName,
      lastName: a.lastName,
      role: ROLES.APPRENANT,
      team: team._id,
      jobTitle: a.jobTitle,
      department: a.department,
    });
    apprenants.push({ user: u, profile: a });
  }

  logger.info(`Users : 1 admin + 1 manager + ${apprenants.length} apprenants`);
  return { admin, manager, team, apprenants };
}

// =========================================================
// 3. Courses + Modules + ContentItems (placeholders Cloudinary)
// =========================================================
const COURSE_TEMPLATES = [
  {
    domaine: 'hydraulique',
    title: 'Hydraulique industrielle — Niveau débutant',
    niveau: 'debutant',
    equipement: 'Circuits hydrauliques standards',
    modules: ['Principes de base', 'Lecture des schémas ISO 1219', 'Pompes et vérins'],
  },
  {
    domaine: 'electrique',
    title: 'Électricité industrielle — Habilitation B1',
    niveau: 'intermediaire',
    equipement: 'Armoires BT 230/400V',
    modules: ['Sécurité électrique', 'Lecture schéma unifilaire'],
  },
  {
    domaine: 'pneumatique',
    title: 'Pneumatique — Maintenance préventive',
    niveau: 'debutant',
    equipement: 'Vérins et distributeurs Festo',
    modules: ['Composants pneumatiques', 'Diagnostic pannes'],
  },
  {
    domaine: 'mecanique',
    title: 'Mécanique — Roulements et transmissions',
    niveau: 'intermediaire',
    equipement: 'Roulements SKF, courroies',
    modules: ['Lubrification', 'Alignement laser'],
  },
  {
    domaine: 'automatisme',
    title: 'Automatisme — Programmation Siemens S7',
    niveau: 'avance',
    equipement: 'Automate S7-1500',
    modules: ['Bases du LD', 'Diagnostic en ligne TIA'],
  },
  {
    domaine: 'securite',
    title: 'Sécurité — Consignation et LOTO',
    niveau: 'debutant',
    equipement: 'Tous équipements',
    modules: ['Procédure consignation', 'EPI et risques'],
  },
];

async function seedCourses(admin) {
  const courses = [];
  const allModules = [];

  for (const tpl of COURSE_TEMPLATES) {
    const course = await Course.create({
      title: tpl.title,
      description: `Formation ${tpl.domaine} pour techniciens — ${tpl.modules.length} modules.`,
      domaine: tpl.domaine,
      niveau: tpl.niveau,
      equipement: tpl.equipement,
      tags: [tpl.domaine, tpl.niveau],
      createdBy: admin._id,
      isPublished: true,
      publishedAt: daysAgo(randInt(20, 60)),
      estimatedDurationMin: tpl.modules.length * 60,
    });

    const courseModules = [];
    for (let i = 0; i < tpl.modules.length; i += 1) {
      // ContentItem placeholder pour le module (vidéo simulée)
      const item = await ContentItem.create({
        type: CONTENT_TYPES.VIDEO,
        title: `Vidéo : ${tpl.modules[i]}`,
        description: `Démonstration ${tpl.domaine}.`,
        cloudinary: {
          publicId: `seed/${tpl.domaine}-${i}`,
          url: 'https://example.com/placeholder.mp4',
          secureUrl: 'https://example.com/placeholder.mp4',
          format: 'mp4',
          bytes: 5_000_000,
          duration: 600,
        },
        uploadedBy: admin._id,
        transcript: { status: 'done', text: '...', language: 'fr' },
      });

      const mod = await Module.create({
        title: tpl.modules[i],
        description: `Module ${i + 1} — ${tpl.modules[i]}`,
        course: course._id,
        order: i,
        items: [item._id],
        objectives: [
          `Comprendre ${tpl.modules[i].toLowerCase()}`,
          `Appliquer en situation réelle`,
        ],
        // Le module 2+ a le précédent en prérequis
        prerequisites: i > 0 ? [courseModules[i - 1]._id] : [],
        passingScore: 70,
        estimatedDurationMin: 60,
        isPublished: true,
      });
      courseModules.push(mod);
      allModules.push({ module: mod, domaine: tpl.domaine, niveau: tpl.niveau });
    }

    course.modules = courseModules.map((m) => m._id);
    await course.save();
    courses.push(course);
  }

  logger.info(`Courses : ${courses.length} cours, ${allModules.length} modules au total`);
  return { courses, modules: allModules };
}

// =========================================================
// 4. Questions par module (6-8 par module, mix MCQ/VF, difficulté variée)
// =========================================================
function generateQuestionTemplates(domaine, niveau) {
  // Banque de questions par domaine — simples mais avec domaine/niveau attachés
  // pour faire fonctionner radar + gap analysis.
  const banks = {
    hydraulique: [
      ['mcq', 'Quelle est l\'unité standard de pression dans le SI ?', ['pascal (Pa)', 'bar', 'psi', 'atm'], 'a', 0.2],
      ['mcq', '1 bar équivaut à environ :', ['1 Pa', '100 Pa', '1000 Pa', '100 000 Pa'], 'd', 0.4],
      ['true_false', 'Le débit se mesure en L/min ou m³/h.', null, true, 0.3],
      ['mcq', 'Le rôle d\'un limiteur de pression est de :', ['augmenter le débit', 'protéger le circuit', 'refroidir l\'huile', 'filtrer'], 'b', 0.5],
      ['mcq', 'Symbole ISO 1219 : un cercle traversé d\'une flèche représente :', ['une pompe', 'un vérin', 'un moteur', 'un filtre'], 'a', 0.6],
      ['true_false', 'Une pompe à engrenages est une pompe volumétrique.', null, true, 0.7],
      ['mcq', 'Cause typique de cavitation :', ['huile trop chaude', 'aspiration insuffisante', 'pression excessive', 'filtre neuf'], 'b', 0.8],
      ['true_false', 'Plus le diamètre d\'un tuyau est petit, plus les pertes de charge sont faibles.', null, false, 0.5],
    ],
    electrique: [
      ['mcq', 'L\'habilitation B1 permet de :', ['exécuter sous tension', 'consigner', 'travailler hors tension sous surveillance', 'délivrer un permis'], 'c', 0.3],
      ['true_false', 'La tension dangereuse pour l\'humain en BT alternatif commence à 50V.', null, true, 0.4],
      ['mcq', 'Couleur d\'un conducteur de protection (PE) :', ['bleu', 'rouge', 'vert/jaune', 'noir'], 'c', 0.2],
      ['mcq', 'La loi d\'Ohm s\'écrit :', ['U = R × I', 'P = U + I', 'I = U + R', 'R = U + I'], 'a', 0.4],
      ['true_false', 'Un disjoncteur différentiel protège contre les contacts indirects.', null, true, 0.5],
      ['mcq', 'En triphasé 400V, la tension entre phase et neutre est :', ['230V', '400V', '690V', '110V'], 'a', 0.6],
      ['mcq', 'IP65 signifie :', ['résistant à l\'eau', 'résistant aux chocs', 'isolation classe 65', 'rendement 65%'], 'a', 0.7],
      ['true_false', 'On peut intervenir en BT sans EPI si on est seul.', null, false, 0.3],
    ],
    pneumatique: [
      ['mcq', 'Pression de service typique d\'un réseau pneumatique industriel :', ['1 bar', '6-8 bar', '50 bar', '200 bar'], 'b', 0.3],
      ['true_false', 'Un FRL = Filtre + Régulateur + Lubrificateur.', null, true, 0.4],
      ['mcq', 'Un distributeur 5/2 a :', ['2 orifices, 5 positions', '5 orifices, 2 positions', '5 lignes 2 ports', '5 m³ 2 bars'], 'b', 0.5],
      ['mcq', 'Cause de bruit anormal sur un vérin :', ['huile excessive', 'fuite interne', 'tension réseau', 'éclairage faible'], 'b', 0.6],
      ['true_false', 'L\'air comprimé est moins dangereux que l\'huile sous pression.', null, false, 0.7],
      ['mcq', 'Pour ralentir un vérin en fin de course on utilise :', ['un détendeur', 'un amortisseur', 'un échangeur', 'un capteur'], 'b', 0.5],
      ['true_false', 'Le silencieux d\'échappement augmente la consommation d\'air.', null, false, 0.6],
    ],
    mecanique: [
      ['mcq', 'Symptôme typique d\'un roulement défaillant :', ['couleur changeante', 'bruit irrégulier + vibrations', 'huile transparente', 'baisse de tension'], 'b', 0.3],
      ['true_false', 'L\'alignement laser remplace le réglage à la règle.', null, true, 0.4],
      ['mcq', 'La graisse NLGI 2 est :', ['très fluide', 'consistance moyenne', 'solide', 'liquide'], 'b', 0.5],
      ['mcq', 'Dans une transmission par courroie, la tension correcte se vérifie :', ['à l\'oeil', 'avec un tensiomètre', 'au son', 'jamais'], 'b', 0.6],
      ['true_false', 'Un défaut d\'alignement augmente la consommation énergétique.', null, true, 0.5],
      ['mcq', 'Dégât typique d\'un mauvais montage de roulement :', ['écaillage', 'rouille uniforme', 'bruit faible', 'graissage excessif'], 'a', 0.7],
      ['true_false', 'On peut graisser un roulement étanche.', null, false, 0.6],
    ],
    automatisme: [
      ['mcq', 'En LD (Ladder), un contact NF est :', ['ouvert au repos', 'fermé au repos', 'jamais utilisé', 'identique au NO'], 'b', 0.4],
      ['true_false', 'Une variable %M est une mémoire interne dans S7.', null, true, 0.5],
      ['mcq', 'Cycle automate de base :', ['lecture entrées → traitement → écriture sorties', 'écriture → lecture', 'aléatoire', 'continu'], 'a', 0.5],
      ['mcq', 'Pour forcer une sortie en TIA Portal :', ['Online & Diagnostics → Modify', 'éteindre l\'automate', 'redémarrer', 'éditer le Hardware'], 'a', 0.7],
      ['true_false', 'Un Profinet peut transporter des données déterministes.', null, true, 0.7],
      ['mcq', 'Type de donnée pour un compteur dans S7 :', ['BOOL', 'INT', 'REAL', 'TIME'], 'b', 0.5],
      ['true_false', 'On peut modifier le programme automate sans le mettre en STOP.', null, true, 0.8],
    ],
    securite: [
      ['mcq', 'L\'acronyme LOTO signifie :', ['Lock-Out Tag-Out', 'Low Operation Top Order', 'List Of Tools Online', 'Lock Off Test On'], 'a', 0.3],
      ['true_false', 'La consignation impose la pose d\'un cadenas personnel.', null, true, 0.4],
      ['mcq', 'EPI obligatoire pour intervention électrique :', ['gants isolants + casque + écran', 'lunettes de soleil', 'chaussures de course', 'casquette'], 'a', 0.3],
      ['mcq', 'La fiche d\'analyse de risques se complète :', ['après l\'intervention', 'avant', 'jamais', 'pendant'], 'b', 0.4],
      ['true_false', 'Un permis de feu est nécessaire pour souder hors atelier.', null, true, 0.5],
      ['mcq', 'Code couleur ISO d\'un panneau d\'interdiction :', ['vert', 'rouge', 'jaune', 'bleu'], 'b', 0.3],
      ['true_false', 'Un harnais antichute se vérifie tous les 5 ans seulement.', null, false, 0.5],
    ],
  };
  return banks[domaine] || [];
}

async function seedQuestions(modules) {
  let total = 0;
  for (const { module, domaine, niveau } of modules) {
    const tpls = generateQuestionTemplates(domaine, niveau);
    for (const [type, text, options, correct, difficulty] of tpls) {
      const doc = {
        module: module._id,
        type,
        text,
        explanation: `Voir le module « ${module.title} » pour le détail.`,
        difficulty,
        domaine,
        niveau,
        isActive: true,
        isGenerated: false,
      };
      if (type === 'mcq') {
        doc.options = options.map((t, i) => ({
          id: String.fromCharCode(97 + i), // a, b, c, d
          text: t,
        }));
        doc.correctOptionId = correct;
      } else {
        doc.correctAnswer = correct;
      }
      await Question.create(doc);
      total += 1;
    }
  }
  logger.info(`Questions : ${total} créées`);
}

// =========================================================
// 5. Simulation : sessions de quiz + answers + progress + reviews
// =========================================================

/**
 * Probabilité qu'un apprenant réponde correctement à une question.
 * - Compétence de base (mastery) selon profil par domaine
 * - Modulée par difficulté (question dure → moins de chance)
 */
function answerProbability(profile, question) {
  let mastery = 0.5; // moyenne par défaut
  if (profile.strongDomains.includes(question.domaine)) mastery = 0.85;
  else if (profile.weakDomains.includes(question.domaine)) mastery = 0.35;
  // Difficulté 0 = trivial (toujours correct), 1 = expert
  const difficultyPenalty = question.difficulty * 0.4;
  return Math.max(0.05, Math.min(0.98, mastery - difficultyPenalty + rand(-0.1, 0.1)));
}

async function simulateLearningHistory(apprenants, modules, courses) {
  const allModuleIds = modules.map((m) => m.module._id);
  const moduleByIdx = new Map(modules.map((m) => [m.module._id.toString(), m]));

  let sessionsCount = 0;
  let answersCount = 0;
  let progressCount = 0;
  let reviewsCount = 0;

  for (const { user, profile } of apprenants) {
    // Pick 4-6 modules à étudier (peut couvrir plusieurs cours)
    const studied = sample(modules, randInt(4, 6));

    for (const m of studied) {
      // Charger les questions du module
      const questions = await Question.find({
        module: m.module._id,
        isActive: true,
      }).lean();
      if (questions.length === 0) continue;

      // 1 à 3 sessions sur ce module dans les 30 derniers jours
      const sessionCount = randInt(1, 3);
      let bestScore = 0;
      let lastScore = 0;
      let attempts = 0;

      for (let s = 0; s < sessionCount; s += 1) {
        const dayOffset = randInt(0, 29);
        const startedAt = daysAgo(dayOffset);
        const completedAt = new Date(startedAt.getTime() + randInt(3, 15) * 60_000);

        const totalQ = Math.min(questions.length, randInt(5, 8));
        const sampledQs = sample(questions, totalQ);

        // Simuler les réponses
        let correctAnswers = 0;
        let theta = 0;
        const thetaHistory = [0];
        const answersDocs = [];
        for (let i = 0; i < sampledQs.length; i += 1) {
          const q = sampledQs[i];
          const p = answerProbability(profile, q);
          const isCorrect = Math.random() < p;
          if (isCorrect) correctAnswers += 1;
          // Theta simple : +0.3 si correct, -0.3 sinon
          theta += isCorrect ? 0.3 : -0.3;
          theta = Math.max(-3, Math.min(3, theta));
          thetaHistory.push(theta);

          const ansDoc = {
            question: q._id,
            questionIndex: i,
            isCorrect,
            timeSpentMs: randInt(8000, 45000),
            answeredAt: new Date(startedAt.getTime() + i * 30_000),
          };
          if (q.type === 'mcq') {
            ansDoc.selectedOptionId = isCorrect
              ? q.correctOptionId
              : pick(q.options.filter((o) => o.id !== q.correctOptionId).map((o) => o.id));
          } else {
            ansDoc.selectedAnswer = isCorrect ? q.correctAnswer : !q.correctAnswer;
          }
          answersDocs.push(ansDoc);
        }

        const score = Math.round((correctAnswers / totalQ) * 100);
        const session = await QuizSession.create({
          user: user._id,
          module: m.module._id,
          status: 'completed',
          questions: sampledQs.map((q) => q._id),
          currentIndex: totalQ,
          totalQuestions: totalQ,
          correctAnswers,
          score,
          thetaEstimate: theta,
          thetaHistory,
          startedAt,
          completedAt,
          timeSpentSec: Math.round((completedAt - startedAt) / 1000),
          createdAt: startedAt,
          updatedAt: completedAt,
        });
        sessionsCount += 1;

        // Insertion bulk Answer
        for (const a of answersDocs) {
          await Answer.create({ ...a, session: session._id });
          answersCount += 1;
        }

        bestScore = Math.max(bestScore, score);
        lastScore = score;
        attempts += 1;
      }

      // Progress
      const passingScore = 70;
      const passed = bestScore >= passingScore;
      // Trouver course du module
      const course = courses.find(
        (c) => c.modules.map((id) => id.toString()).includes(m.module._id.toString()),
      );
      await Progress.create({
        user: user._id,
        module: m.module._id,
        course: course?._id || m.module.course,
        status: passed ? 'completed' : 'in_progress',
        bestScore,
        attempts,
        lastAttemptAt: daysAgo(randInt(0, 5)),
        completedAt: passed ? daysAgo(randInt(0, 10)) : null,
      });
      progressCount += 1;

      // ReviewSchedule SM-2 si module complété
      if (passed) {
        // 30% des révisions sont dues aujourd'hui pour avoir des "Révisions du jour"
        const dueToday = Math.random() < 0.3;
        const interval = randInt(3, 14);
        await ReviewSchedule.create({
          user: user._id,
          module: m.module._id,
          easeFactor: rand(2.0, 2.8).toFixed(2) * 1,
          interval,
          repetitions: attempts,
          nextReviewDate: dueToday ? daysAgo(0) : new Date(Date.now() + interval * 24 * 3600_000),
          lastReviewDate: daysAgo(randInt(1, 7)),
          lastScore: 4,
          totalReviews: attempts,
        });
        reviewsCount += 1;
      }
    }
  }

  logger.info(
    `History : ${sessionsCount} sessions, ${answersCount} réponses, ${progressCount} progress, ${reviewsCount} révisions planifiées`,
  );
}

// =========================================================
// 6. Notifications non lues
// =========================================================
async function seedNotifications(apprenants, courses) {
  let count = 0;
  for (const { user } of apprenants) {
    // 2-4 notifs par apprenant
    const n = randInt(2, 4);
    for (let i = 0; i < n; i += 1) {
      const type = pick(['course_new', 'review_due', 'quiz_done']);
      const course = pick(courses);
      const isRead = Math.random() < 0.3; // 30% déjà lues
      await Notification.create({
        user: user._id,
        type,
        title:
          type === 'course_new'
            ? `Nouveau cours : ${course.title}`
            : type === 'review_due'
            ? 'Révision SM-2 disponible'
            : 'Quiz terminé !',
        body:
          type === 'course_new'
            ? `${course.domaine} · ${course.niveau}`
            : type === 'review_due'
            ? 'Un module est dû pour révision aujourd\'hui.'
            : 'Score enregistré, ta progression a été mise à jour.',
        link: type === 'course_new' ? `/library/${course.slug}` : '/dashboard',
        readAt: isRead ? daysAgo(randInt(0, 3)) : null,
        createdAt: daysAgo(randInt(0, 7)),
      });
      count += 1;
    }
  }
  logger.info(`Notifications : ${count} créées`);
}

// =========================================================
// Main
// =========================================================
async function main() {
  await connectDB();
  if (mongoose.connection.readyState !== 1) {
    logger.error('Database not connected — aborting seed:demo');
    process.exit(1);
  }

  logger.warn('=== SEED DEMO : reset complet ===');
  await resetAll();

  const { admin, apprenants } = await seedUsers();
  const { courses, modules } = await seedCourses(admin);
  await seedQuestions(modules);
  await simulateLearningHistory(apprenants, modules, courses);
  await seedNotifications(apprenants, courses);

  logger.info('');
  logger.info('=== Seed démo terminé avec succès ===');
  logger.info('Comptes :');
  logger.info('  admin@pfe.local / Admin123!');
  logger.info('  manager@pfe.local / Manager123!');
  logger.info('  ahmed.bensaid@pfe.local / Tech123!  (fort hydraulique/mécanique)');
  logger.info('  laura.martin@pfe.local / Tech123!   (faible hydraulique/pneu)');
  logger.info('  yann.bernard@pfe.local / Tech123!   (sénior, top performer)');
  logger.info('  mohamed.tazi@pfe.local / Tech123!   (apprenti, plusieurs lacunes)');
  logger.info('  + 4 autres techniciens variés');

  await disconnectDB();
  process.exit(0);
}

main().catch(async (err) => {
  logger.error(`Seed démo failed: ${err.stack || err.message}`);
  await disconnectDB();
  process.exit(1);
});
