export function nameError(value) {
    return value.trim().length > 60 ? "profile.nameLong" : null;
}

export function phoneError(value) {
    const phone = value.trim();
    if (!phone) {
        return null;
    }

    const digits = phone.replace(/\D/g, "");
    if (phone.length > 20 || digits.length < 6 || digits.length > 15 || !/^[-0-9+() ]+$/.test(phone)) {
        return "profile.phoneInvalid";
    }
    return null;
}