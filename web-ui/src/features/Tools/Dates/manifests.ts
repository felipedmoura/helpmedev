import { CalendarMinus2, CalendarPlus2, CalendarRange } from 'lucide-react';

import { ToolCategory } from '_enums/Tool/ToolCategory';
import { defineKitTool, lazyNamed } from '_features/Tools/Kit/define';
import { fourLocales } from '_features/Tools/Kit/messages';

import type * as Components from './components';

const load = (name: keyof typeof Components) => lazyNamed(() => import('./components'), name);

const shiftLabels = fourLocales(
  {
    startDate: 'Start date',
    amount: 'Amount',
    unit: 'Unit',
    unitDays: 'Days',
    unitWeeks: 'Weeks',
    unitMonths: 'Months',
    unitYears: 'Years',
    resultDate: 'Resulting date',
    weekday: 'Weekday',
    locale: 'en',
  },
  {
    startDate: 'Data inicial',
    amount: 'Quantidade',
    unit: 'Unidade',
    unitDays: 'Dias',
    unitWeeks: 'Semanas',
    unitMonths: 'Meses',
    unitYears: 'Anos',
    resultDate: 'Data resultante',
    weekday: 'Dia da semana',
    locale: 'pt-BR',
  },
  {
    startDate: 'Fecha inicial',
    amount: 'Cantidad',
    unit: 'Unidad',
    unitDays: 'Días',
    unitWeeks: 'Semanas',
    unitMonths: 'Meses',
    unitYears: 'Años',
    resultDate: 'Fecha resultante',
    weekday: 'Día de la semana',
    locale: 'es',
  },
  {
    startDate: 'Date de départ',
    amount: 'Quantité',
    unit: 'Unité',
    unitDays: 'Jours',
    unitWeeks: 'Semaines',
    unitMonths: 'Mois',
    unitYears: 'Années',
    resultDate: 'Date obtenue',
    weekday: 'Jour de la semaine',
    locale: 'fr',
  },
);

export const daysBetweenDates = defineKitTool({
  id: 'days-between-dates',
  category: ToolCategory.DateTime,
  icon: CalendarRange,
  tags: [
    'dates',
    'datas',
    'days between',
    'dias entre datas',
    'difference',
    'diferenca',
    'business days',
    'dias uteis',
    'age',
  ],
  name: fourLocales(
    'Days Between Dates',
    'Contador de Dias entre Datas',
    'Contador de Días entre Fechas',
    'Jours entre deux dates',
  ),
  description: fourLocales(
    'Count the days, weeks, months, years and business days between two dates.',
    'Conte os dias, semanas, meses, anos e dias úteis entre duas datas.',
    'Cuenta los días, semanas, meses, años y días hábiles entre dos fechas.',
    'Comptez les jours, semaines, mois, années et jours ouvrés entre deux dates.',
  ),
  extra: fourLocales(
    {
      from: 'From',
      to: 'To',
      inclusive: 'Count both end dates',
      days: 'Days',
      weeksAndDays: 'Weeks and days',
      weeksAndDaysValue: '{{weeks}} weeks and {{days}} days',
      yearsMonthsDays: 'Years, months and days',
      yearsMonthsDaysValue: '{{years}} years, {{months}} months and {{days}} days',
      businessDays: 'Business days (Mon–Fri)',
      hours: 'Hours',
      negativeNote: 'The end date is before the start date, so the number of days is negative.',
    },
    {
      from: 'De',
      to: 'Até',
      inclusive: 'Contar as duas datas',
      days: 'Dias',
      weeksAndDays: 'Semanas e dias',
      weeksAndDaysValue: '{{weeks}} semanas e {{days}} dias',
      yearsMonthsDays: 'Anos, meses e dias',
      yearsMonthsDaysValue: '{{years}} anos, {{months}} meses e {{days}} dias',
      businessDays: 'Dias úteis (seg–sex)',
      hours: 'Horas',
      negativeNote: 'A data final é anterior à inicial, por isso o número de dias é negativo.',
    },
    {
      from: 'Desde',
      to: 'Hasta',
      inclusive: 'Contar ambas fechas',
      days: 'Días',
      weeksAndDays: 'Semanas y días',
      weeksAndDaysValue: '{{weeks}} semanas y {{days}} días',
      yearsMonthsDays: 'Años, meses y días',
      yearsMonthsDaysValue: '{{years}} años, {{months}} meses y {{days}} días',
      businessDays: 'Días hábiles (lun–vie)',
      hours: 'Horas',
      negativeNote: 'La fecha final es anterior a la inicial, por eso el número de días es negativo.',
    },
    {
      from: 'Du',
      to: 'Au',
      inclusive: 'Compter les deux dates',
      days: 'Jours',
      weeksAndDays: 'Semaines et jours',
      weeksAndDaysValue: '{{weeks}} semaines et {{days}} jours',
      yearsMonthsDays: 'Années, mois et jours',
      yearsMonthsDaysValue: '{{years}} ans, {{months}} mois et {{days}} jours',
      businessDays: 'Jours ouvrés (lun–ven)',
      hours: 'Heures',
      negativeNote: 'La date de fin précède la date de début : le nombre de jours est négatif.',
    },
  ),
  component: load('DaysBetweenDates'),
});

export const addDays = defineKitTool({
  id: 'add-days-to-date',
  category: ToolCategory.DateTime,
  icon: CalendarPlus2,
  tags: ['add', 'somar', 'days', 'dias', 'date', 'data', 'deadline', 'prazo', 'future'],
  name: fourLocales(
    'Add Days to a Date',
    'Somar Dias em Datas',
    'Sumar Días a una Fecha',
    'Ajouter des jours à une date',
  ),
  description: fourLocales(
    'Add days, weeks, months or years to a date and see the resulting day of the week.',
    'Some dias, semanas, meses ou anos a uma data e veja o dia da semana resultante.',
    'Suma días, semanas, meses o años a una fecha y consulta el día de la semana resultante.',
    'Ajoutez des jours, semaines, mois ou années à une date et voyez le jour de la semaine obtenu.',
  ),
  extra: shiftLabels,
  component: load('AddDays'),
});

export const subtractDays = defineKitTool({
  id: 'subtract-days-from-date',
  category: ToolCategory.DateTime,
  icon: CalendarMinus2,
  tags: ['subtract', 'subtrair', 'days', 'dias', 'date', 'data', 'ago', 'atras', 'past'],
  name: fourLocales(
    'Subtract Days from a Date',
    'Subtrair Dias em Datas',
    'Restar Días a una Fecha',
    "Soustraire des jours d'une date",
  ),
  description: fourLocales(
    'Subtract days, weeks, months or years from a date and see the resulting day of the week.',
    'Subtraia dias, semanas, meses ou anos de uma data e veja o dia da semana resultante.',
    'Resta días, semanas, meses o años a una fecha y consulta el día de la semana resultante.',
    "Soustrayez des jours, semaines, mois ou années d'une date et voyez le jour de la semaine obtenu.",
  ),
  extra: shiftLabels,
  component: load('SubtractDays'),
});

export const dateTools = [daysBetweenDates, addDays, subtractDays];
