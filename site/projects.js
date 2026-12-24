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

// AAIF organization events are selectable, but do not add an eleventh project.
export function groupOf(data, project) {
  if (project === 'radar') return 'aaif';
  return data.projects.find((p) => p.id === project)?.group;
}

export function selection(data, params) {
  const group = data.groups.find((g) => g.id === params.get('group'))?.id || '';
  const project = projectCounts(data).find((p) => p.id === params.get('project'))?.id || '';
  return { group, project: !group || groupOf(data, project) === group ? project : '' };
}

export function projectSections(data, counts, group = '') {
  const sections = [];
  for (const g of data.groups) {
    if (group && g.id !== group) continue;
    const members = counts.filter((p) => groupOf(data, p.id) === g.id);
    const projects = members.filter((p) => !p.independent);
    const independent = members.filter((p) => p.independent);
    sections.push({ ...g, projects });
    if (independent.length)
      sections.push({ id: 'independent', name: '独立项目', projects: independent });
  }
  return sections;
}

export const totalPRs = (projects) => projects.reduce((sum, p) => sum + p.n, 0);
