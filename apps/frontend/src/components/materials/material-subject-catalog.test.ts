import { describe, expect, it } from 'vitest';
import { groupUploadSubjects } from './material-subject-catalog';

describe('upload subject groups', () => {
  const subjects = [
    { id: 'six', code: '06', name: 'Analysis', description: null },
    { id: 'one', code: '01', name: 'Programming', description: null },
    { id: 'two', code: '02', name: 'Algebra', description: null },
    { id: 'nine', code: '09', name: 'Discrete algebra', description: null },
  ];
  const placements = [
    { subjectId: 'one', careerId: 'ii', careerName: 'Engineering', year: 1 },
    { subjectId: 'two', careerId: 'ii', careerName: 'Engineering', year: 1 },
    { subjectId: 'six', careerId: 'ii', careerName: 'Engineering', year: 1 },
    { subjectId: 'nine', careerId: 'ii', careerName: 'Engineering', year: 2 },
  ];
  it('uses real year and plan ordering instead of alphabetic subject names', () => {
    const groups = groupUploadSubjects(subjects, placements, '');
    expect(groups.map((group) => group.label)).toEqual(['1° AÑO', '2° AÑO']);
    expect(groups[0].subjects.map((subject) => subject.code)).toEqual(['01', '02', '06']);
  });
  it('retains year groups when searching and never invents missing placements', () => {
    const groups = groupUploadSubjects(subjects, placements, 'algebra');
    expect(groups.map((group) => [group.label, group.subjects[0].code])).toEqual([
      ['1° AÑO', '02'],
      ['2° AÑO', '09'],
    ]);
    expect(groupUploadSubjects(subjects, [], '')[0].label).toBe('AÑO NO INFORMADO');
  });
  it('deduplicates subjects shared by careers without inventing a year for optativas', () => {
    const groups = groupUploadSubjects(
      subjects,
      [...placements, { subjectId: 'one', careerId: 'other', careerName: 'Other', year: null }],
      '',
    );
    expect(
      groups.flatMap((group) => group.subjects).filter((subject) => subject.id === 'one'),
    ).toHaveLength(1);
    expect(
      groupUploadSubjects([subjects[1]], [{ ...placements[0], year: null }], '')[0].label,
    ).toBe('OPTATIVAS');
  });
});
