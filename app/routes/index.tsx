import { writeReadableStreamToWritable } from "@react-router/node";
import { Writable } from "node:stream";

const encoder = new TextEncoder();

function delay(ms: number) {
    return new Promise((resolve) => setTimeout(resolve, ms));
}

function createSlowStream() {
    let count = 0;

    return new ReadableStream({
        async pull(controller) {
            await delay(1000);
            controller.enqueue(
                encoder.encode(`data: ${JSON.stringify({ count: ++count })}\n\n`)
            );
        },
    });
}

function createFakeResponse(disconnectAfterMs: number) {
    const writable = new Writable({
        write(_chunk, _encoding, callback) {
            callback();
        },
    });

    setTimeout(() => {
        writable.emit("close");
    }, disconnectAfterMs);

    return writable;
}

export async function loader() {
    console.log("[repro] Starting deterministic in-app reproduction for #15287");

    const stream = createSlowStream();
    const writable = createFakeResponse(1500);

    try {
        await writeReadableStreamToWritable(stream, writable);
    } catch (error) {
        console.error(
            "[repro] Caught write failure; vulnerable versions crash from the next-tick writable error.",
            error
        );
    }

    return new Response(
        "The reproduction route returned, so this runtime did not crash from the unhandled writable error.",
        {
            status: 500,
            headers: {
                "Content-Type": "text/plain; charset=utf-8",
            },
        }
    );
}
