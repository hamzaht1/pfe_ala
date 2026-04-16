/**
 * Barrel export — import centralisé des modèles.
 * Usage : import { User, Course } from '../models/index.js';
 */
export { default as User } from './User.js';
export { default as Team } from './Team.js';
export { default as Course } from './Course.js';
export { default as Module } from './Module.js';
export { default as ContentItem } from './ContentItem.js';
export { default as DocumentChunk } from './DocumentChunk.js';
export * from './constants.js';
