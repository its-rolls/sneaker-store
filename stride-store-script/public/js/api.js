// One helper for every call to our server.
export async function api(path, { method = "GET", body } = {}) {
    const options = { method, headers: {} };

    if (body !== undefined) {
        options.headers["Content-Type"] = "application/json";
        options.body = JSON.stringify(body);
    }

    const response = await fetch("/api" + path, options);
    let data = null;

    try {
        data = await response.json();
    } catch (error) {
        data = null;
    }

    if (!response.ok) {
        const error = new Error(data?.error || "Something went wrong. Please try again.");
        error.status = response.status;
        error.details = data?.details || {};
        throw error;
    }

    return data;
}
