// Count the whole time window before applying a project or status selection.
export function projectCounts(data, rows = data.items) {
  const projects = [...data.projects];
  const isFoundation = (item) => item.project === 'radar';
  if (data.items.some(isFoundation) || data.events.some(isFoundation))
    projects.push({ id: 'radar', name: 'AAIF' });

  const counts = new Map();
  for (const { kind, project } of rows) {
    if (kind === 'pr') counts.set(project, (counts.get(project) || 0) + 1);
  }
  return projects
    .map((p) => ({ ...p, n: counts.get(p.id) || 0 }))
    .sort((a, b) => b.n - a.n);
}
