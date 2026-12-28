import { getDb, unwrap, assertFound } from './base.js';

const PROJECT_FIELDS = 'id, project_name, description, default_language, file_count, created_at, updated_at';

// List projects owned by the user, newest updated first.
export async function listProjects(db, userId) {
  return unwrap(await getDb(db).from('projects').select(PROJECT_FIELDS)
    .eq('user_id', userId).order('updated_at', { ascending: false }), 'Could not list projects.') || [];
}

// Create a project for the user.
export async function createProject(db, row) {
  return assertFound(unwrap(await getDb(db).from('projects').insert(row).select().single(), 'Could not create project.'));
}

// Get one project owned by the user.
export async function getProject(db, userId, projectId) {
  return unwrap(await getDb(db).from('projects').select('*').eq('id', projectId).eq('user_id', userId).single(), 'Could not load project.');
}

// Update project metadata owned by the user.
export async function updateProject(db, userId, projectId, changes) {
  return assertFound(unwrap(await getDb(db).from('projects')
    .update({ ...changes, updated_at: new Date().toISOString() })
    .eq('id', projectId).eq('user_id', userId).select().single(), 'Could not update project.'));
}

// Delete a project owned by the user (files and review links cascade/set null).
export async function deleteProject(db, userId, projectId) {
  unwrap(await getDb(db).from('projects').delete().eq('id', projectId).eq('user_id', userId), 'Could not delete project.');
}

// List file snapshots stored for a project.
export async function listProjectFiles(db, userId, projectId, includeContent = false) {
  const columns = includeContent
    ? 'id, file_name, language, content, char_count, updated_at'
    : 'id, file_name, language, char_count, updated_at';
  return unwrap(await getDb(db).from('project_files')
    .select(columns)
    .eq('project_id', projectId).eq('user_id', userId).order('file_name'), 'Could not list project files.') || [];
}

// Load full content of one project file.
export async function getProjectFile(db, userId, projectId, fileName) {
  return unwrap(await getDb(db).from('project_files')
    .select('*').eq('project_id', projectId).eq('user_id', userId).eq('file_name', fileName).single(), 'Could not load file.');
}

// Upsert multiple file snapshots for a project, then refresh file_count.
export async function upsertProjectFiles(db, userId, projectId, files) {
  const rows = files.map((file) => ({
    project_id: projectId,
    user_id: userId,
    file_name: file.fileName,
    language: file.language,
    content: file.code,
    char_count: file.code.length,
    updated_at: new Date().toISOString()
  }));
  const saved = unwrap(await getDb(db).from('project_files')
    .upsert(rows, { onConflict: 'project_id,file_name' }).select(), 'Could not save project files.') || [];

  const total = unwrap(await getDb(db).from('project_files')
    .select('id', { count: 'exact', head: true }).eq('project_id', projectId).eq('user_id', userId), 'Could not count project files.');
  await updateProject(db, userId, projectId, { file_count: total?.count || 0 });
  return saved;
}

// Remove a file snapshot from a project.
export async function deleteProjectFile(db, userId, projectId, fileName) {
  unwrap(await getDb(db).from('project_files')
    .delete().eq('project_id', projectId).eq('user_id', userId).eq('file_name', fileName), 'Could not delete project file.');
  const total = unwrap(await getDb(db).from('project_files')
    .select('id', { count: 'exact', head: true }).eq('project_id', projectId).eq('user_id', userId), 'Could not count project files.');
  await updateProject(db, userId, projectId, { file_count: total?.count || 0 });
}
