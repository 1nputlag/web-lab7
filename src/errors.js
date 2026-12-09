// Помилка з HTTP-кодом. Її кидають маршрути, а відповідь формує обробник помилок у main.js.
export class HttpError extends Error {
    constructor(status, error, message, headers) {
        super(message);
        this.status = status;     // код стану HTTP
        this.error = error;       // машинний код помилки для клієнта
        this.headers = headers;   // додаткові заголовки (наприклад, Allow для 405)
    }
}

// Обробник для непідтримуваного методу на існуючому шляху: 405 і заголовок Allow.
export function methodNotAllowed(...methods) {
    const allow = methods.join(', ');
    return (req) => {
        throw new HttpError(405, 'method_not_allowed',
            `Метод ${req.method} не підтримується. Дозволено: ${allow}`, { Allow: allow });
    };
}
