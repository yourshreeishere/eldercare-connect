function startOfDay(date) {
    const copy = new Date(date);
    copy.setHours(0, 0, 0, 0);
    return copy;
}

export function startOfToday() {
    return startOfDay(new Date());
}

export function describeWhen(eventDate, now = new Date()) {
    const time = eventDate.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
    const dayDiff = Math.round((startOfDay(eventDate) - startOfDay(now)) / 86400000);

    if (dayDiff === 0) {
        return `Today at ${time}`;
    }
    if (dayDiff === 1) {
        return `Tomorrow at ${time}`;
    }

    const dayName = eventDate.toLocaleDateString([], { weekday: "long" });
    if (dayDiff > 1 && dayDiff < 7) {
        return `In ${dayDiff} days, ${dayName} at ${time}`;
    }

    const date = eventDate.toLocaleDateString([], {
        weekday: "short",
        day: "numeric",
        month: "short",
    });
    return `${date} at ${time}`;
}