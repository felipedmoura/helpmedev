<?php

declare(strict_types=1);

namespace HelpMeDev\Laravel\Dates;

enum HolidayId: string
{
    case NewYear = 'newYear';
    case CarnivalMonday = 'carnivalMonday';
    case CarnivalTuesday = 'carnivalTuesday';
    case GoodFriday = 'goodFriday';
    case Easter = 'easter';
    case Tiradentes = 'tiradentes';
    case LabourDay = 'labourDay';
    case CorpusChristi = 'corpusChristi';
    case Independence = 'independence';
    case OurLady = 'ourLady';
    case AllSouls = 'allSouls';
    case Republic = 'republic';
    case BlackConsciousness = 'blackConsciousness';
    case Christmas = 'christmas';
}
