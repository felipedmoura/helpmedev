import { generateCnpj } from '_features/Tools/Documents/cnpj';
import { generateCpf } from '_features/Tools/Documents/cpf';
import { generateCep } from '_features/Tools/Documents/cep';
import { generateRg } from '_features/Tools/Documents/rg';
import { generateStateRegistration, stateRegistrationUfs } from '_features/Tools/Documents/stateRegistration';
import { chance, pick, randomBetween, randomDigits, randomInt, shuffle, times } from '_features/Tools/Kit/random';

import {
  bloodTypes,
  cities,
  companyActivities,
  companySuffixes,
  companyWords,
  courses,
  emailDomains,
  femaleNames,
  jobTitles,
  languageLevels,
  maleNames,
  mobileDdds,
  neighborhoods,
  nickAdjectives,
  nickNouns,
  skills,
  streets,
  surnames,
  universities,
  zodiac,
  type City,
} from './data';

export type Gender = 'male' | 'female';

export function randomGender(): Gender {
  return chance(50) ? 'male' : 'female';
}

export function generateName(options: { gender?: Gender | 'any'; surnames?: number } = {}): string {
  const gender = options.gender && options.gender !== 'any' ? options.gender : randomGender();
  const first = pick(gender === 'male' ? maleNames : femaleNames);
  const last = shuffle(surnames).slice(0, Math.max(1, options.surnames ?? 1));

  return [first, ...last].join(' ');
}

const stripAccents = (value: string): string => value.normalize('NFD').replace(/\p{Diacritic}/gu, '');
const slug = (value: string): string =>
  stripAccents(value)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '');

export type NickStyle = 'gamer' | 'cool' | 'simple';

const leet: Record<string, string> = { a: '4', e: '3', i: '1', o: '0', s: '5', t: '7' };

export function generateNick(
  options: { style?: NickStyle; numbers?: boolean; leet?: boolean; separator?: string } = {},
): string {
  const separator = options.separator ?? '';
  const adjective = pick(nickAdjectives);
  const noun = pick(nickNouns);
  let nick: string;

  switch (options.style ?? 'gamer') {
    case 'simple':
      nick = `${slug(pick([...maleNames, ...femaleNames]))}${separator}${slug(pick(surnames))}`;
      break;
    case 'cool':
      nick = `${noun}${separator}${adjective}`;
      break;
    default:
      nick = `${adjective}${separator}${noun}`;
  }

  if (options.leet) {
    nick = Array.from(nick)
      .map((char) => (chance(60) ? (leet[char.toLowerCase()] ?? char) : char))
      .join('');
  }

  return options.numbers ? `${nick}${separator}${String(randomInt(chance(50) ? 100 : 10000))}` : nick;
}

export function generatePhone(mobile = true): string {
  const ddd = pick(mobileDdds);
  const number = mobile ? `9${randomDigits(8).join('')}` : `${String(randomBetween(2, 5))}${randomDigits(7).join('')}`;

  return `(${ddd}) ${number.slice(0, number.length - 4)}-${number.slice(-4)}`;
}

export function generateBirthDate(minAge = 18, maxAge = 70): Date {
  const now = new Date();
  const year = now.getFullYear() - randomBetween(minAge, maxAge);

  return new Date(Date.UTC(year, randomInt(12), randomBetween(1, 28)));
}

export const formatIsoDate = (date: Date): string => date.toISOString().slice(0, 10);

export const formatBrDate = (date: Date): string => {
  const [year, month, day] = formatIsoDate(date).split('-');

  return `${day ?? ''}/${month ?? ''}/${year ?? ''}`;
};

export interface Address {
  street: string;
  number: string;
  neighborhood: string;
  city: string;
  uf: string;
  cep: string;
}

export function generateAddress(city: City = pick(cities)): Address {
  return {
    street: pick(streets),
    number: String(randomBetween(1, 3000)),
    neighborhood: pick(neighborhoods),
    city: city.name,
    uf: city.uf,
    cep: generateCep({ formatted: true, uf: city.uf }),
  };
}

export const formatAddress = (a: Address): string =>
  `${a.street}, ${a.number} - ${a.neighborhood}, ${a.city}/${a.uf}, CEP ${a.cep}`;

export interface Person {
  name: string;
  gender: Gender;
  birthDate: Date;
  age: number;
  cpf: string;
  rg: string;
  email: string;
  phone: string;
  mobile: string;
  address: Address;
  bloodType: string;
  sign: string;
  height: number;
  weight: number;
  mother: string;
  father: string;
}

export function signOf(date: Date): string {
  const edges = [20, 19, 21, 20, 21, 21, 23, 23, 23, 23, 22, 22];
  const month = date.getUTCMonth();
  const index = date.getUTCDate() < (edges[month] ?? 20) ? month : month + 1;

  return zodiac[index % 12] ?? zodiac[0];
}

export function generatePerson(options: { gender?: Gender | 'any'; formatted?: boolean } = {}): Person {
  const gender = options.gender && options.gender !== 'any' ? options.gender : randomGender();
  const family = shuffle(surnames).slice(0, 2);
  const name = `${pick(gender === 'male' ? maleNames : femaleNames)} ${family.join(' ')}`;
  const birthDate = generateBirthDate();
  const now = new Date();
  const age =
    now.getUTCFullYear() -
    birthDate.getUTCFullYear() -
    (now.getTime() < Date.UTC(now.getUTCFullYear(), birthDate.getUTCMonth(), birthDate.getUTCDate()) ? 1 : 0);
  const [first = 'user', ...rest] = stripAccents(name).toLowerCase().split(' ');

  return {
    name,
    gender,
    birthDate,
    age,
    cpf: generateCpf({ formatted: options.formatted ?? true }),
    rg: generateRg({ formatted: options.formatted ?? true }),
    email: `${first}.${rest.at(-1) ?? 'mail'}${String(randomInt(100))}@${pick(emailDomains)}`,
    phone: generatePhone(false),
    mobile: generatePhone(true),
    address: generateAddress(),
    bloodType: pick(bloodTypes),
    sign: signOf(birthDate),
    height: randomBetween(150, 195) / 100,
    weight: randomBetween(48, 110),
    mother: `${pick(femaleNames)} ${family[1] ?? ''} ${pick(surnames)}`.trim(),
    father: `${pick(maleNames)} ${family[1] ?? ''} ${pick(surnames)}`.trim(),
  };
}

export interface Company {
  legalName: string;
  tradeName: string;
  cnpj: string;
  stateRegistration: string;
  email: string;
  phone: string;
  site: string;
  openedAt: Date;
  address: Address;
}

export function generateCompany(options: { formatted?: boolean } = {}): Company {
  const word = pick(companyWords);
  const activity = pick(companyActivities);
  const tradeName = `${word} ${activity}`;
  const domain = `${slug(tradeName)}.com.br`;
  const address = generateAddress();
  const openedAt = generateBirthDate(1, 30);

  return {
    legalName: `${tradeName} ${pick(companySuffixes)}`,
    tradeName,
    cnpj: generateCnpj({ formatted: options.formatted ?? true }),
    stateRegistration: generateStateRegistration(stateRegistrationUfs.includes(address.uf) ? address.uf : 'SP', {
      formatted: options.formatted ?? true,
    }),
    email: `contato@${domain}`,
    phone: generatePhone(false),
    site: `www.${domain}`,
    openedAt,
    address,
  };
}

export interface Resume {
  person: Person;
  objective: string;
  experience: { company: string; role: string; from: number; to: number | null; summary: string }[];
  education: { course: string; institution: string; from: number; to: number }[];
  skills: string[];
  languages: [string, string][];
}

export function generateResume(): Resume {
  const person = generatePerson({ formatted: true });
  const role = pick(jobTitles);
  const thisYear = new Date().getFullYear();
  const graduation = thisYear - randomBetween(2, 12);
  let end = thisYear;
  const experience = times(randomBetween(2, 3), (index) => {
    const duration = randomBetween(1, 4);
    const entry = {
      company: `${pick(companyWords)} ${pick(companyActivities)} ${pick(companySuffixes)}`,
      role: index === 0 ? role : pick(jobTitles),
      from: end - duration,
      to: index === 0 ? null : end,
      summary: 'Responsável por planejar, executar e acompanhar entregas, apoiando a equipe e reportando resultados.',
    };

    end -= duration;

    return entry;
  });

  return {
    person,
    objective: `Atuar como ${role} em uma empresa que valorize resultados, aprendizado contínuo e trabalho em equipe.`,
    experience,
    education: [
      {
        course: pick(courses),
        institution: `${pick(universities)} de ${pick(cities).name}`,
        from: graduation - 4,
        to: graduation,
      },
    ],
    skills: shuffle(skills).slice(0, 6),
    languages: shuffle(languageLevels)
      .slice(0, 2)
      .map(([language, level]) => [language, level] as [string, string]),
  };
}

export function resumeToText(
  resume: Resume,
  labels: Record<'objective' | 'experience' | 'education' | 'skills' | 'languages' | 'present', string>,
): string {
  const { person } = resume;
  const lines = [
    person.name,
    formatAddress(person.address),
    `${person.mobile} · ${person.email}`,
    '',
    labels.objective.toUpperCase(),
    resume.objective,
    '',
    labels.experience.toUpperCase(),
    ...resume.experience.flatMap((job) => [
      `${job.role} — ${job.company} (${String(job.from)}–${job.to === null ? labels.present : String(job.to)})`,
      `  ${job.summary}`,
    ]),
    '',
    labels.education.toUpperCase(),
    ...resume.education.map((item) => `${item.course} — ${item.institution} (${String(item.from)}–${String(item.to)})`),
    '',
    labels.skills.toUpperCase(),
    resume.skills.join(', '),
    '',
    labels.languages.toUpperCase(),
    ...resume.languages.map(([language, level]) => `${language}: ${level}`),
  ];

  return lines.join('\n');
}
