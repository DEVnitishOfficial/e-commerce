// The shop works in Indian time, so a day starts at midnight there and not in UTC.
// A day is a text such as "2027-01-31". Two of them can be compared with "<".
const INDIA_OFFSET_MS = 5.5 * 60 * 60 * 1000;

const DAY_MS = 24 * 60 * 60 * 1000;

const dayInIndia = (date: Date) => new Date(date.getTime() + INDIA_OFFSET_MS).toISOString().slice(0, 10);
const todayInIndia = () => dayInIndia(new Date());
const addDays = (day: string, days: number) => new Date(Date.parse(day) + days * DAY_MS).toISOString().slice(0, 10);
const startOfDayInIndia = (day: string) => new Date(Date.parse(`${day}T00:00:00Z`) - INDIA_OFFSET_MS);

export { addDays, dayInIndia, todayInIndia, startOfDayInIndia };
