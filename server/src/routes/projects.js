import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { supabaseAdmin } from '../config/supabase.js';
import { validateBody } from '../middleware/validate.js';
import * as projectsRepo from '../repositories/projects.js';
import { NotFoundError } from '../errors/AppError.js';
import { createProjectSchema, updateProjectSchema, upsertProjectFilesSchema } from '../validators/schemas.js';

const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res)).catch(next);

export function projectsRouter(express) {
  const router = express.Router();
  router.use(requireAuth);
  router.use((req, _res, next) => { req.db = req.app.locals.db || supabaseAdmin; next(); });

  router.get('/', wrap(async (req, res) => {
    res.json({ projects: await projectsRepo.listProjects(req.db, req.user.id) });
  }));

  router.post('/', validateBody(createProjectSchema), wrap(async (req, res) => {
    const { projectName, description, defaultLanguage, files } = req.body;
    const project = await projectsRepo.createProject(req.db, {
      user_id: req.user.id,
      project_name: projectName,
      description: description ?? null,
      default_language: defaultLanguage ?? null,
      file_count: files?.length || 0
    });
    if (files?.length) await projectsRepo.upsertProjectFiles(req.db, req.user.id, project.id, files);
    res.status(201).json({ project });
  }));

  router.get('/:id', wrap(async (req, res) => {
    const project = await projectsRepo.getProject(req.db, req.user.id, req.params.id);
    if (!project) throw new NotFoundError('Project not found.');
    const files = await projectsRepo.listProjectFiles(req.db, req.user.id, req.params.id, true);
    res.json({ project, files });
  }));

  router.patch('/:id', validateBody(updateProjectSchema), wrap(async (req, res) => {
    const { projectName, description, defaultLanguage } = req.body;
    const changes = {};
    if (projectName !== undefined) changes.project_name = projectName;
    if (description !== undefined) changes.description = description;
    if (defaultLanguage !== undefined) changes.default_language = defaultLanguage;
    const project = await projectsRepo.updateProject(req.db, req.user.id, req.params.id, changes);
    res.json({ project });
  }));

  router.delete('/:id', wrap(async (req, res) => {
    await projectsRepo.deleteProject(req.db, req.user.id, req.params.id);
    res.json({ success: true });
  }));

  router.put('/:id/files', validateBody(upsertProjectFilesSchema), wrap(async (req, res) => {
    const project = await projectsRepo.getProject(req.db, req.user.id, req.params.id);
    if (!project) throw new NotFoundError('Project not found.');
    const saved = await projectsRepo.upsertProjectFiles(req.db, req.user.id, req.params.id, req.body.files);
    res.json({ files: saved });
  }));

  router.get('/:id/files/:fileName', wrap(async (req, res) => {
    const file = await projectsRepo.getProjectFile(req.db, req.user.id, req.params.id, req.params.fileName);
    if (!file) throw new NotFoundError('Project file not found.');
    res.json({ file });
  }));

  router.delete('/:id/files/:fileName', wrap(async (req, res) => {
    await projectsRepo.deleteProjectFile(req.db, req.user.id, req.params.id, req.params.fileName);
    res.json({ success: true });
  }));

  return router;
}
