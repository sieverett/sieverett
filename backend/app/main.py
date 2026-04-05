from __future__ import annotations

import asyncio
import json
import logging
from typing import Any

from fastapi import FastAPI, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
import websockets

from app.config import settings

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

app = FastAPI(title="Converse AI", version="0.1.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

DEEPGRAM_WS_URL = "wss://api.deepgram.com/v1/listen"


@app.get("/health")
async def health() -> dict[str, str]:
    return {"status": "ok"}


@app.websocket("/ws/audio")
async def audio_ws(websocket: WebSocket) -> None:
    """Handle a browser WebSocket that streams mic audio.

    Flow:
    1. Accept the browser connection.
    2. Open a live-streaming WebSocket to Deepgram Nova-2.
    3. Forward raw audio bytes from the browser to Deepgram.
    4. Relay transcript events from Deepgram back to the browser as JSON.
    5. On disconnect, tear everything down cleanly.
    """
    await websocket.accept()
    logger.info("Browser WebSocket connected")

    try:
        settings.validate()
    except RuntimeError as exc:
        await websocket.send_text(
            json.dumps({"type": "error", "message": str(exc)})
        )
        await websocket.close(code=1008, reason=str(exc))
        return

    # Rolling transcript built from final results
    transcript_parts: list[str] = []

    # Build Deepgram streaming URL with query params
    params = (
        f"model={settings.deepgram_model}"
        f"&language=en"
        f"&encoding=linear16"
        f"&sample_rate={settings.sample_rate}"
        f"&interim_results=true"
        f"&punctuate=true"
    )
    dg_url = f"{DEEPGRAM_WS_URL}?{params}"
    dg_headers = {"Authorization": f"Token {settings.deepgram_api_key}"}

    dg_ws: Any = None

    async def relay_deepgram_transcripts(dg_ws: Any) -> None:
        """Read transcript messages from Deepgram and forward to browser."""
        try:
            async for raw_msg in dg_ws:
                try:
                    msg = json.loads(raw_msg)
                    if msg.get("type") == "Results":
                        channel = msg.get("channel", {})
                        alternatives = channel.get("alternatives", [])
                        if not alternatives:
                            continue
                        text = alternatives[0].get("transcript", "")
                        is_final = msg.get("is_final", False)

                        if not text:
                            continue

                        if is_final:
                            transcript_parts.append(text)

                        await websocket.send_text(
                            json.dumps(
                                {"type": "transcript", "text": text, "is_final": is_final}
                            )
                        )
                except (json.JSONDecodeError, KeyError, IndexError):
                    logger.debug("Skipping non-transcript Deepgram message")
        except websockets.exceptions.ConnectionClosed:
            logger.info("Deepgram WebSocket closed")
        except Exception:
            logger.exception("Error relaying Deepgram transcripts")

    try:
        async with websockets.connect(dg_url, extra_headers=dg_headers) as dg_ws:
            logger.info("Connected to Deepgram streaming API")

            # Start a background task to relay transcripts from Deepgram → browser
            relay_task = asyncio.create_task(relay_deepgram_transcripts(dg_ws))

            try:
                while True:
                    data = await websocket.receive()

                    if "bytes" in data:
                        await dg_ws.send(data["bytes"])
                    elif "text" in data:
                        payload = json.loads(data["text"])
                        msg_type = payload.get("type")
                        if msg_type == "ping":
                            await websocket.send_text(json.dumps({"type": "pong"}))
                        elif msg_type == "get_transcript":
                            await websocket.send_text(
                                json.dumps(
                                    {
                                        "type": "full_transcript",
                                        "parts": transcript_parts,
                                        "text": " ".join(transcript_parts),
                                    }
                                )
                            )
            except WebSocketDisconnect:
                logger.info("Browser WebSocket disconnected")
            except Exception:
                logger.exception("Error in audio WebSocket receive loop")
            finally:
                relay_task.cancel()
                try:
                    await relay_task
                except asyncio.CancelledError:
                    pass

    except Exception:
        logger.exception("Failed to connect to Deepgram")
        await websocket.send_text(
            json.dumps({"type": "error", "message": "Failed to connect to Deepgram"})
        )
        await websocket.close(code=1011, reason="Deepgram connection failed")
        return

    logger.info(
        "Session ended — %d final transcript segments collected",
        len(transcript_parts),
    )
