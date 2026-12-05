import { getDepartments, getCategories, getProjects, getYears } from './queries';

export async function getOptionMap() {
  const [departments, categories, projects, years] = await Promise.all([
    getDepartments(),
    getCategories(),
    getProjects({}),
    getYears(),
  ]);
  return {
    departments: departments.map((d) => ({ value: String(d.id), label: d.name })),
    categories: categories.map((c) => ({ value: String(c.id), label: c.name })),
    projects: projects.map((p: any) => ({ value: String(p.id), label: p.name })),
    years: years.map((y) => ({ value: String(y), label: `FY ${y}` })),
  };
}
