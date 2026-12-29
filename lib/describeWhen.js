function startOfDay(date) {
    const copy = new Date(date);
    copy.setHours(0, 0, 0, 0);
    return copy;
}

export function startOfToday() {
    return startOfDay(new Date());
}

export function isToday(eventDate, now = new Date()) {
    return startOfDay(eventDate).getTime() === startOfDay(now).getTime();
}

export function formatTime(date, t) {
    const hours24 = date.getHours();
    const hours12 = hours24 % 12 === 0 ? 12 : hours24 % 12;
    const minutes = String(date.getMinutes()).padStart(2, "0");

    let part = "night";
    if (hours24 >= 4 && hours24 < 12) {
        part = "morning";
    } else if (hours24 >= 12 && hours24 < 16) {
        part = "afternoon";
    } else if (hours24 >= 16 && hours24 < 19) {
        part = "evening";
    }

    return t("time.format", {
        h: hours12,
        m: minutes,
        ampm: hours24 < 12 ? "AM" : "PM",
        part: t(`time.part.${part}`),
    });
}

export function formatDateTime(date, t) {
    return t("when.later", {
        weekday: t(`weekday.${date.getDay()}`),
        day: date.getDate(),
        month: t(`month.${date.getMonth()}`),
        time: formatTime(date, t),
    });
}

export function describeWhen(eventDate, t, now = new Date()) {
    const time = formatTime(eventDate, t);
    const dayDiff = Math.round((startOfDay(eventDate) - startOfDay(now)) / 86400000);

    if (dayDiff === 0) {
        return t("when.today", { time });
    }
    if (dayDiff === 1) {
        return t("when.tomorrow", { time });
    }
    if (dayDiff > 1 && dayDiff < 7) {
        return t("when.inDays", {
            count: dayDiff,
            weekday: t(`weekday.${eventDate.getDay()}`),
            time,
        });
    }
    return formatDateTime(eventDate, t);
}