import { useCallback, useState } from 'react';
import { apiRequest } from '../lib/api';

// Manages saved project workspaces and their file snapshots.
export function useProjects(token) {
  const [projects, setProjects] = useState([]);
  const [error, setError] = useState('');

  const loadProjects = useCallback(async () => {
    if (!token) return;
    try {
      const data = await apiRequest('/api/projects', token);
      setProjects(data.projects || []);
    } catch (e) {
      setError(e.message);
    }
  }, [token]);

  const createProject = useCallback(async (payload) => {
    const data = await apiRequest('/api/projects', token, { method: 'POST', body: JSON.stringify(payload) });
    await loadProjects();
    return data.project;
  }, [token, loadProjects]);

  const deleteProject = useCallback(async (id) => {
    await apiRequest(`/api/projects/${id}`, token, { method: 'DELETE' });
    setProjects((prev) => prev.filter((p) => p.id !== id));
  }, [token]);

  const getProject = useCallback((id) => apiRequest(`/api/projects/${id}`, token), [token]);
  const saveFiles = useCallback(async (id, files) => {
    const data = await apiRequest(`/api/projects/${id}/files`, token, {
      method: 'PUT', body: JSON.stringify({ files })
    });
    await loadProjects();
    return data;
  }, [token, loadProjects]);

  return { projects, error, setError, loadProjects, createProject, deleteProject, getProject, saveFiles };
}
