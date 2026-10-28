#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
server.py · Servidor HTTP local para Organizador de Imágenes
===========================================================
- Sirve los archivos estáticos desde la raíz del proyecto.
- Desactiva el caché agresivo del navegador para desarrollo (no más 304 antiguos).
- Recibe logs y errores del frontend en /api/log y los imprime en la consola del servidor.
"""

import sys
import os
import json
import urllib.parse
from http.server import HTTPServer, SimpleHTTPRequestHandler
import socket

# Asegurar que el directorio de trabajo es la raíz del proyecto (un nivel arriba de scripts/)
BASE_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
os.chdir(BASE_DIR)

# Códigos de color ANSI para Windows Terminal / Consola
CLR_RED    = "\033[91m"
CLR_YELLOW = "\033[93m"
CLR_GREEN  = "\033[92m"
CLR_CYAN   = "\033[96m"
CLR_BOLD   = "\033[1m"
CLR_DIM    = "\033[2m"
CLR_RESET  = "\033[0m"

# Habilitar ANSI en Windows si es posible
if os.name == 'nt':
    try:
        import ctypes
        kernel32 = ctypes.windll.kernel32
        kernel32.SetConsoleMode(kernel32.GetStdHandle(-11), 7)
    except Exception:
        pass


class AppHTTPRequestHandler(SimpleHTTPRequestHandler):
    """Handler con soporte para logging desde el cliente y control de caché."""

    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=BASE_DIR, **kwargs)

    def end_headers(self):
        # Desactivar caché para evitar que el navegador guarde versiones viejas de JS/CSS
        self.send_header("Cache-Control", "no-cache, no-store, must-revalidate")
        self.send_header("Pragma", "no-cache")
        self.send_header("Expires", "0")
        self.send_header("Access-Control-Allow-Origin", "*")
        super().end_headers()

    def send_header(self, keyword, value):
        # Bloquear Last-Modified y ETag para que el navegador nunca pueda hacer 304
        if keyword.lower() in ("last-modified", "etag"):
            return
        super().send_header(keyword, value)

    def do_OPTIONS(self):
        """Manejo de CORS preflight."""
        self.send_response(204)
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Content-Type")
        self.end_headers()

    def do_POST(self):
        """Manejo de endpoints POST como /api/log."""
        parsed_url = urllib.parse.urlparse(self.path)

        if parsed_url.path in ("/api/log", "/__log"):
            try:
                length = int(self.headers.get("Content-Length", 0))
                body = self.rfile.read(length).decode("utf-8", errors="replace")
                data = json.loads(body) if body else {}
                self._print_client_log(data)
            except Exception as e:
                print(f"[server] Error procesando log del cliente: {e}", flush=True)

            self.send_response(204)
            self.send_header("Content-Type", "text/plain")
            self.end_headers()
            return

        super().do_POST()

    def do_GET(self):
        """Manejo de GET y fallback para /api/log?msg=..."""
        parsed_url = urllib.parse.urlparse(self.path)

        if parsed_url.path in ("/api/log", "/__log"):
            qs = urllib.parse.parse_qs(parsed_url.query)
            data = {k: v[0] for k, v in qs.items()}
            self._print_client_log(data)
            self.send_response(204)
            self.send_header("Content-Type", "text/plain")
            self.end_headers()
            return

        # Eliminar If-Modified-Since / If-None-Match del request para impedir 304
        if "If-Modified-Since" in self.headers:
            del self.headers["If-Modified-Since"]
        if "If-None-Match" in self.headers:
            del self.headers["If-None-Match"]

        super().do_GET()

    def _print_client_log(self, data):
        level = (data.get("level") or "error").lower()
        msg   = data.get("message") or data.get("msg") or "Error desconocido"
        src   = data.get("source") or data.get("url") or ""
        line  = data.get("line") or data.get("lineno") or ""
        col   = data.get("col") or data.get("colno") or ""
        stack = data.get("stack") or ""

        tag_color = CLR_RED if level == "error" else CLR_YELLOW
        tag_name  = "CLIENT ERROR" if level == "error" else "CLIENT WARN"

        print(f"\n{tag_color}{CLR_BOLD}[{tag_name}]{CLR_RESET} {msg}", flush=True)
        if src or line:
            loc = f"{src}:{line}" + (f":{col}" if col else "")
            print(f"  {CLR_CYAN}--> Ubicación:{CLR_RESET} {loc}", flush=True)
        if stack:
            # Imprimir stack indentado
            stack_lines = stack.strip().splitlines()
            print(f"  {CLR_DIM}Traceback:{CLR_RESET}", flush=True)
            for sl in stack_lines[:8]:  # primeras 8 líneas relevantes
                print(f"    {CLR_DIM}{sl.strip()}{CLR_RESET}", flush=True)
        print("", flush=True)

    def log_message(self, format, *args):
        # Suprimir logs ruidosos de /api/log para no duplicar en terminal
        if len(args) > 0 and isinstance(args[0], str) and "/api/log" in args[0]:
            return
        super().log_message(format, *args)


def run_server(port=8080):
    server_address = ("", port)
    HTTPServer.allow_reuse_address = True

    try:
        httpd = HTTPServer(server_address, AppHTTPRequestHandler)
    except OSError as err:
        print(f"{CLR_RED}[ERROR] No se pudo iniciar el servidor en el puerto {port}: {err}{CLR_RESET}")
        print(f"Es probable que el puerto ya esté en uso por otra ventana.")
        sys.exit(1)

    print(f"{CLR_GREEN}========================================{CLR_RESET}")
    print(f" {CLR_BOLD}Organizador de Imágenes · Servidor Web{CLR_RESET}")
    print(f"{CLR_GREEN}========================================{CLR_RESET}")
    print(f" Directorio raíz : {BASE_DIR}")
    print(f" URL local       : http://localhost:{port}")
    print(f" Captura logs    : Activa en terminal (sin popups en frontend)")
    print(f" Control de caché: Desactivado (recarga siempre archivos nuevos)")
    print(f"{CLR_GREEN}========================================{CLR_RESET}\n")

    try:
        httpd.serve_forever()
    except KeyboardInterrupt:
        print("\n[server] Servidor detenido por el usuario.")
    finally:
        httpd.server_close()


if __name__ == "__main__":
    port = 8080
    if len(sys.argv) > 1:
        try:
            port = int(sys.argv[1])
        except ValueError:
            pass
    run_server(port)
