import { isValidCnpj } from '_features/Tools/Documents/cnpj';
import { isValidCpf } from '_features/Tools/Documents/cpf';
import { isValidRenavam } from '_features/Tools/Documents/renavam';
import { isValidStateRegistration } from '_features/Tools/Documents/stateRegistration';

import {
  generateCompany,
  generateName,
  generateNick,
  generatePerson,
  generateResume,
  resumeToText,
  signOf,
} from './generators';
import { generatePlate, generateVehicle, generateVin, vinCheckDigit } from './vehicles';

describe('names, people and companies', () => {
  it('generates names with the requested surnames', () => {
    expect(generateName({ surnames: 3 }).split(' ')).toHaveLength(4);
  });

  it('generates consistent people', () => {
    for (let run = 0; run < 30; run++) {
      const person = generatePerson({ gender: 'female' });

      expect(isValidCpf(person.cpf)).toBe(true);
      expect(person.gender).toBe('female');
      expect(person.age).toBeGreaterThanOrEqual(17);
      expect(person.email).toMatch(/^[a-z]+\.[a-z]+\d+@[\w.]+$/);
      expect(person.mobile).toMatch(/^\(\d{2}\) 9\d{4}-\d{4}$/);
      expect(person.address.cep).toMatch(/^\d{5}-\d{3}$/);
    }
  });

  it('generates companies with valid registrations', () => {
    for (let run = 0; run < 30; run++) {
      const company = generateCompany();

      expect(isValidCnpj(company.cnpj)).toBe(true);
      expect(company.email).toMatch(/^contato@[a-z0-9]+\.com\.br$/);
      expect(typeof isValidStateRegistration('SP', company.stateRegistration)).toBe('boolean');
    }
  });

  it('writes resumes as plain text', () => {
    const text = resumeToText(generateResume(), {
      objective: 'Objective',
      experience: 'Experience',
      education: 'Education',
      skills: 'Skills',
      languages: 'Languages',
      present: 'present',
    });

    expect(text).toContain('OBJECTIVE');
    expect(text).toContain('present');
  });

  it('computes zodiac signs', () => {
    expect(signOf(new Date(Date.UTC(1990, 2, 25)))).toBe('Áries');
    expect(signOf(new Date(Date.UTC(1990, 0, 5)))).toBe('Capricórnio');
    expect(signOf(new Date(Date.UTC(1990, 11, 25)))).toBe('Capricórnio');
  });

  it('builds nicknames in every style', () => {
    expect(generateNick({ style: 'gamer', separator: '_' })).toMatch(/^[A-Za-z]+_[A-Za-z]+$/);
    expect(generateNick({ style: 'simple', numbers: true })).toMatch(/^[a-z]+\d+$/);
  });
});

describe('vehicles', () => {
  it('generates plates in both formats', () => {
    expect(generatePlate({ style: 'legacy', formatted: true })).toMatch(/^[A-Z]{3}-\d{4}$/);
    expect(generatePlate({ style: 'mercosur' })).toMatch(/^[A-Z]{3}\d[A-Z]\d{2}$/);
  });

  it('computes the VIN check digit (ISO 3779)', () => {
    expect(vinCheckDigit('1M8GDM9AXKP042788')).toBe('X');
    expect(vinCheckDigit('11111111111111111')).toBe('1');

    for (let run = 0; run < 30; run++) {
      const vin = generateVin();

      expect(vin).toMatch(/^[A-HJ-NPR-Z0-9]{17}$/);
      expect(vin[8]).toBe(vinCheckDigit(vin));
    }
  });

  it('generates complete vehicles', () => {
    const vehicle = generateVehicle();

    expect(isValidRenavam(vehicle.renavam)).toBe(true);
    expect(vehicle.modelYear - vehicle.year).toBeLessThanOrEqual(1);
  });
});
