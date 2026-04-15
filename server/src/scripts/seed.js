/**
 * Seed script — peuple la base avec des données de démonstration.
 *
 * Usage : npm run seed
 *
 * Comportement : DROP tout puis recrée. Utiliser uniquement en dev.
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
  ContentItem,
  Course,
  Module,
  ROLES,
  Team,
  User,
  CONTENT_TYPES,
  DOMAINES,
  NIVEAUX,
} from '../models/index.js';

async function resetCollections() {
  const collections = [User, Team, Course, Module, ContentItem];
  for (const Model of collections) {
    await Model.deleteMany({});
    logger.info(`Cleared ${Model.modelName}`);
  }
}

async function seedUsers() {
  // Admin
  const admin = await User.create({
    email: 'admin@pfe.local',
    passwordHash: 'Admin123!',
    firstName: 'Admin',
    lastName: 'Système',
    role: ROLES.ADMIN,
    jobTitle: 'Responsable plateforme',
    department: 'IT',
  });

  // Manager
  const manager = await User.create({
    email: 'manager@pfe.local',
    passwordHash: 'Manager123!',
    firstName: 'Sophie',
    lastName: 'Durand',
    role: ROLES.MANAGER,
    jobTitle: 'Chef d\'équipe maintenance',
    department: 'Maintenance industrielle',
  });

  // Équipe du manager
  const team = await Team.create({
    name: 'Équipe Hydraulique Usine A',
    description: 'Techniciens maintenance hydraulique — site Nord',
    manager: manager._id,
    site: 'Usine A',
  });

  // Apprenants rattachés à l'équipe
  const apprenants = await User.create([
    {
      email: 'ahmed.bensaid@pfe.local',
      passwordHash: 'Tech123!',
      firstName: 'Ahmed',
      lastName: 'Bensaïd',
      role: ROLES.APPRENANT,
      team: team._id,
      jobTitle: 'Technicien maintenance N2',
      department: 'Maintenance',
    },
    {
      email: 'laura.martin@pfe.local',
      passwordHash: 'Tech123!',
      firstName: 'Laura',
      lastName: 'Martin',
      role: ROLES.APPRENANT,
      team: team._id,
      jobTitle: 'Technicien maintenance N1',
      department: 'Maintenance',
    },
  ]);

  logger.info(`Created ${1 + 1 + apprenants.length} users (1 admin, 1 manager, ${apprenants.length} apprenants)`);
  return { admin, manager, team, apprenants };
}

async function seedCourse(admin) {
  // ContentItems
  const videoIntro = await ContentItem.create({
    type: CONTENT_TYPES.VIDEO,
    title: 'Introduction aux circuits hydrauliques',
    description: 'Vue d\'ensemble des principes fondamentaux.',
    cloudinary: {
      url: 'https://example.com/video-placeholder.mp4',
      secureUrl: 'https://example.com/video-placeholder.mp4',
      publicId: 'seed/video-intro-hydro',
      format: 'mp4',
      bytes: 12_345_678,
      duration: 420,
    },
    uploadedBy: admin._id,
  });

  const pdfGuide = await ContentItem.create({
    type: CONTENT_TYPES.PDF,
    title: 'Guide des symboles hydrauliques ISO 1219',
    description: 'Référence des symboles normalisés.',
    cloudinary: {
      url: 'https://example.com/guide-placeholder.pdf',
      secureUrl: 'https://example.com/guide-placeholder.pdf',
      publicId: 'seed/pdf-guide-iso',
      format: 'pdf',
      bytes: 2_456_789,
    },
    uploadedBy: admin._id,
  });

  // Course
  const course = await Course.create({
    title: 'Hydraulique industrielle — Niveau débutant',
    description: 'Formation initiale pour techniciens de maintenance.',
    domaine: DOMAINES.HYDRAULIQUE,
    niveau: NIVEAUX.DEBUTANT,
    equipement: 'Circuits hydrauliques standards',
    tags: ['hydraulique', 'débutant', 'ISO-1219'],
    createdBy: admin._id,
    isPublished: true,
    publishedAt: new Date(),
    estimatedDurationMin: 180,
  });

  // Modules
  const moduleIntro = await Module.create({
    title: 'Principes de base',
    description: 'Pression, débit, puissance hydraulique.',
    course: course._id,
    order: 0,
    items: [videoIntro._id],
    objectives: [
      'Comprendre la relation pression/débit',
      'Identifier les composants fondamentaux',
    ],
    passingScore: 70,
    estimatedDurationMin: 60,
    isPublished: true,
  });

  const moduleSymboles = await Module.create({
    title: 'Lecture des schémas',
    description: 'Déchiffrer un schéma hydraulique selon ISO 1219.',
    course: course._id,
    order: 1,
    items: [pdfGuide._id],
    objectives: ['Reconnaître les symboles ISO', 'Lire un schéma simple'],
    prerequisites: [moduleIntro._id],
    passingScore: 70,
    estimatedDurationMin: 90,
    isPublished: true,
  });

  course.modules = [moduleIntro._id, moduleSymboles._id];
  await course.save();

  logger.info(`Created course "${course.title}" with ${course.modules.length} modules`);
  return course;
}

async function main() {
  await connectDB();

  if (mongoose.connection.readyState !== 1) {
    logger.error('Database not connected — aborting seed');
    process.exit(1);
  }

  logger.warn('=== SEED : reset complet de la base ===');
  await resetCollections();

  const { admin } = await seedUsers();
  await seedCourse(admin);

  logger.info('');
  logger.info('=== Seed terminé avec succès ===');
  logger.info('Comptes de test :');
  logger.info('  admin@pfe.local     / Admin123!     (admin)');
  logger.info('  manager@pfe.local   / Manager123!   (manager)');
  logger.info('  ahmed.bensaid@pfe.local  / Tech123! (apprenant)');
  logger.info('  laura.martin@pfe.local   / Tech123! (apprenant)');

  await disconnectDB();
  process.exit(0);
}

main().catch(async (err) => {
  logger.error(`Seed failed: ${err.stack || err.message}`);
  await disconnectDB();
  process.exit(1);
});
