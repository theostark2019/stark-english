/** This maps presentation links only. It never changes authorization of the private routes. */
export function betaDemoHref(path:string):string{
 if(path==='/beta'||path.startsWith('/beta/'))return '/gestao/beta'+path.slice(5);
 if(path.startsWith('/teacher/authoring/import'))return '/gestao/criador/importar';
 if(path.startsWith('/teacher/authoring/offers'))return '/gestao/criador/publicacao?tab=offers';
 if(path.startsWith('/teacher/authoring'))return '/gestao/criador/publicacao';
 if(path==='/teacher')return '/gestao/professor';
 if(path==='/dashboard')return '/gestao/portal/marina';
 if(path==='/courses')return '/gestao/cursos';
 if(path.startsWith('/teacher/invitations')||path.startsWith('/teacher/course-requests'))return '/gestao/matriculas';
 if(path.startsWith('/teacher/'))return '/gestao';
 return path;
}
