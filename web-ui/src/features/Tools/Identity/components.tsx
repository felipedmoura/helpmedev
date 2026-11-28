import { useState } from 'react';
import { Download, RefreshCw } from 'lucide-react';

import { downloadText } from '_features/Tools/Kit/download';
import { ListGenerator } from '_features/Tools/Kit/ListGenerator';
import { asBoolean, asString, type OptionDef } from '_features/Tools/Kit/option-values';
import { times } from '_features/Tools/Kit/random';
import { RecordGenerator } from '_features/Tools/Kit/RecordGenerator';
import { useToolTranslation } from '_features/Tools/tool-context';
import { ToolToolbar } from '_layout/tool';
import { Button, CopyButton, Heading, Paper, Text } from '_ui';

import {
  formatAddress,
  formatBrDate,
  generateCompany,
  generateName,
  generateNick,
  generatePerson,
  generateResume,
  resumeToText,
  type Gender,
  type NickStyle,
} from './generators';
import { generatePlate, generateVehicle, type PlateStyle } from './vehicles';

const genderOption: OptionDef = {
  kind: 'select',
  key: 'gender',
  label: 'gender',
  default: 'any',
  choices: [
    { value: 'any', label: 'anyGender' },
    { value: 'male', label: 'male' },
    { value: 'female', label: 'female' },
  ],
};

export function NameGenerator() {
  return (
    <ListGenerator
      defaultCount={10}
      maxCount={200}
      options={[genderOption, { kind: 'number', key: 'surnames', label: 'surnames', default: 1, min: 1, max: 4 }]}
      generate={(values, count) =>
        times(count, () =>
          generateName({ gender: asString(values.gender) as Gender | 'any', surnames: Number(values.surnames) }),
        )
      }
    />
  );
}

export function NickGenerator() {
  return (
    <ListGenerator
      defaultCount={10}
      maxCount={200}
      options={[
        {
          kind: 'select',
          key: 'style',
          label: 'style',
          default: 'gamer',
          choices: [
            { value: 'gamer', label: 'styleGamer' },
            { value: 'cool', label: 'styleCool' },
            { value: 'simple', label: 'styleSimple' },
          ],
        },
        {
          kind: 'select',
          key: 'separator',
          label: 'separator',
          default: '',
          choices: [
            { value: '', label: 'sepNone' },
            { value: '_', text: '_' },
            { value: '.', text: '.' },
            { value: '-', text: '-' },
          ],
        },
        { kind: 'checkbox', key: 'numbers', label: 'numbers', default: true },
        { kind: 'checkbox', key: 'leet', label: 'leet', default: false },
      ]}
      generate={(values, count) =>
        times(count, () =>
          generateNick({
            style: asString(values.style) as NickStyle,
            separator: asString(values.separator),
            numbers: asBoolean(values.numbers),
            leet: asBoolean(values.leet),
          }),
        )
      }
    />
  );
}

export function PersonGenerator() {
  return (
    <RecordGenerator
      options={[genderOption, { kind: 'checkbox', key: 'formatted', label: 'formatted', default: true }]}
      generate={(values, count, t) =>
        times(count, () => {
          const person = generatePerson({
            gender: asString(values.gender) as Gender | 'any',
            formatted: asBoolean(values.formatted),
          });

          return [
            { label: t('fullName'), value: person.name },
            { label: t('gender'), value: t(person.gender) },
            {
              label: t('birthDate'),
              value: `${formatBrDate(person.birthDate)} (${t('years', { count: person.age })})`,
            },
            { label: t('sign'), value: person.sign },
            { label: t('cpf'), value: person.cpf },
            { label: t('rg'), value: person.rg },
            { label: t('email'), value: person.email },
            { label: t('mobile'), value: person.mobile },
            { label: t('phone'), value: person.phone },
            { label: t('address'), value: formatAddress(person.address) },
            { label: t('bloodType'), value: person.bloodType },
            { label: t('height'), value: `${person.height.toFixed(2)} m` },
            { label: t('weight'), value: `${String(person.weight)} kg` },
            { label: t('mother'), value: person.mother },
            { label: t('father'), value: person.father },
          ];
        })
      }
    />
  );
}

export function CompanyGenerator() {
  return (
    <RecordGenerator
      options={[{ kind: 'checkbox', key: 'formatted', label: 'formatted', default: true }]}
      generate={(values, count, t) =>
        times(count, () => {
          const company = generateCompany({ formatted: asBoolean(values.formatted) });

          return [
            { label: t('legalName'), value: company.legalName },
            { label: t('tradeName'), value: company.tradeName },
            { label: t('cnpj'), value: company.cnpj },
            { label: t('stateRegistration'), value: company.stateRegistration },
            { label: t('openedAt'), value: formatBrDate(company.openedAt) },
            { label: t('email'), value: company.email },
            { label: t('phone'), value: company.phone },
            { label: t('site'), value: company.site },
            { label: t('address'), value: formatAddress(company.address) },
          ];
        })
      }
    />
  );
}

export function VehicleGenerator() {
  return (
    <RecordGenerator
      generate={(_values, count, t) =>
        times(count, () => {
          const vehicle = generateVehicle();

          return [
            { label: t('vehicle'), value: `${vehicle.brand} ${vehicle.model}` },
            { label: t('year'), value: `${String(vehicle.year)}/${String(vehicle.modelYear)}` },
            { label: t('color'), value: vehicle.color },
            { label: t('fuel'), value: vehicle.fuel },
            { label: t('plate'), value: vehicle.plate },
            { label: t('renavam'), value: vehicle.renavam },
            { label: t('chassis'), value: vehicle.chassis },
          ];
        })
      }
    />
  );
}

export function PlateGenerator() {
  return (
    <ListGenerator
      defaultCount={10}
      maxCount={200}
      options={[
        {
          kind: 'select',
          key: 'style',
          label: 'plateStyle',
          default: 'any',
          choices: [
            { value: 'any', label: 'plateAny' },
            { value: 'mercosur', label: 'plateMercosur' },
            { value: 'legacy', label: 'plateLegacy' },
          ],
        },
        { kind: 'checkbox', key: 'formatted', label: 'hyphen', default: true },
      ]}
      generate={(values, count) =>
        times(count, () =>
          generatePlate({
            style: asString(values.style) as PlateStyle | 'any',
            formatted: asBoolean(values.formatted),
          }),
        )
      }
    />
  );
}

export function ResumeGenerator() {
  const { t } = useToolTranslation();
  const [resume, setResume] = useState(generateResume);
  const labels = {
    objective: t('objective'),
    experience: t('experience'),
    education: t('education'),
    skills: t('skills'),
    languages: t('languages'),
    present: t('present'),
  };
  const text = resumeToText(resume, labels);
  const { person } = resume;

  return (
    <div className="flex flex-col gap-5">
      <ToolToolbar className="justify-end">
        <CopyButton value={text} />
        <Button
          onClick={() => {
            downloadText('resume.txt', text);
          }}
        >
          <Download aria-hidden className="size-4" />
          {t('download')}
        </Button>
        <Button
          variant="primary"
          onClick={() => {
            setResume(generateResume());
          }}
        >
          <RefreshCw aria-hidden className="size-4" />
          {t('generate')}
        </Button>
      </ToolToolbar>

      <Paper raised className="flex max-w-3xl flex-col gap-4 p-6">
        <header>
          <Heading level={2}>{person.name}</Heading>
          <Text muted className="font-mono text-sm">
            {formatAddress(person.address)}
          </Text>
          <Text muted className="font-mono text-sm">
            {person.mobile} · {person.email}
          </Text>
        </header>
        <section aria-label={labels.objective}>
          <Heading level={3}>{labels.objective}</Heading>
          <Text>{resume.objective}</Text>
        </section>
        <section aria-label={labels.experience}>
          <Heading level={3}>{labels.experience}</Heading>
          <ul className="mt-1 flex flex-col gap-2">
            {resume.experience.map((job) => (
              <li key={`${job.company}-${String(job.from)}`}>
                <p className="font-medium">
                  {job.role} — {job.company}
                </p>
                <p className="text-ink-muted font-mono text-xs">
                  {job.from}–{job.to ?? labels.present}
                </p>
                <p className="text-sm">{job.summary}</p>
              </li>
            ))}
          </ul>
        </section>
        <section aria-label={labels.education}>
          <Heading level={3}>{labels.education}</Heading>
          <ul>
            {resume.education.map((item) => (
              <li key={item.course}>
                {item.course} — {item.institution} ({item.from}–{item.to})
              </li>
            ))}
          </ul>
        </section>
        <section aria-label={labels.skills}>
          <Heading level={3}>{labels.skills}</Heading>
          <Text>{resume.skills.join(' · ')}</Text>
        </section>
        <section aria-label={labels.languages}>
          <Heading level={3}>{labels.languages}</Heading>
          <Text>{resume.languages.map(([language, level]) => `${language} (${level})`).join(' · ')}</Text>
        </section>
      </Paper>
    </div>
  );
}
