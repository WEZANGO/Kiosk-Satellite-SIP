"""Ingress-only administration for the separate UI Lab."""
import copy
from configuration import atomic_json
from flask import abort, jsonify, render_template, request
from server import create_app as base_app
from workspace import WorkspaceStore, sample, blank
from providers import PROVIDERS

def create_app(settings,pbx,gateway_port=8088,ingress_port=8099):
    app=base_app(settings,pbx,gateway_port,ingress_port)
    app.config["SESSION_COOKIE_NAME"]="kiosk_sip_session"
    store=WorkspaceStore(settings.directory,settings.value if settings.path.exists() else None)
    settings.workspace_enabled=store.applied["runtime_enabled"]
    app.config["WORKSPACE_STORE"]=store
    phone=app.view_functions["index"]
    app.add_url_rule("/phone","lab_phone",phone)
    app.view_functions["index"]=lambda: render_template("workspace.html") if request.environ.get("kiosk.ingress") else phone()
    app.view_functions["setup"]=lambda: render_template("workspace.html")
    app.view_functions["save_setup"]=lambda: abort(405)

    def error(exc,status=400):
        return jsonify(ok=False,error=str(exc)),status

    @app.get("/api/setup/workspace")
    def lab_get():
        with store.lock:
            return jsonify(ok=True,**store.public(),providers=PROVIDERS,gateway_port=gateway_port,
                           ports={"ami":5038,"rtp_start":30000,"rtp_end":30100},
                           status=pbx.status())

    @app.post("/api/setup/workspace")
    def lab_save():
        body=request.get_json(silent=True)
        if not isinstance(body,dict) or set(body)!={"draft","revision"}: return error(ValueError("Invalid save request."))
        try:
            with store.lock:
                store.save(body["draft"],body["revision"])
                return jsonify(ok=True,**store.public())
        except RuntimeError as exc: return error(exc,409)
        except (ValueError,TypeError) as exc: return error(exc)

    @app.post("/api/setup/workspace/reset")
    def lab_reset():
        body=request.get_json(silent=True)
        if not isinstance(body,dict) or set(body)!={"revision","sample"} or type(body["sample"]) is not bool: return error(ValueError("Invalid reset request."))
        try:
            with store.lock:
                if body["sample"] and store.applied["runtime_enabled"]: raise RuntimeError("Disable and apply the phone server before loading sample data.")
                store.save(sample() if body["sample"] else blank(),body["revision"])
                return jsonify(ok=True,**store.public())
        except RuntimeError as exc: return error(exc,409)
        except (ValueError,TypeError) as exc: return error(exc)

    @app.post("/api/setup/workspace/apply")
    def lab_apply():
        body=request.get_json(silent=True)
        if not isinstance(body,dict) or set(body)!={"revision"}: return error(ValueError("Invalid apply request."))
        try:
            with store.lock:
                if body["revision"]!=store.revision: raise RuntimeError("Draft changed. Reload and apply again.")
                if store.value["runtime_enabled"]:
                    compiled=store.compile()
                    if compiled["sip_port"] in {gateway_port,ingress_port} or (compiled["audio_target"]=="kiosk" and compiled["intercom_port"] in {gateway_port,ingress_port}):
                        raise ValueError("SIP, callback, and web ports must be distinct.")
                    previous=copy.deepcopy(settings.value)
                    was_enabled=settings.workspace_enabled
                    try:
                        settings.save(compiled)
                        settings.workspace_enabled=True
                        pbx.restart()
                    except (OSError,RuntimeError):
                        atomic_json(settings.path,previous)
                        settings.value=previous
                        settings.workspace_enabled=was_enabled
                        if was_enabled:
                            try: pbx.restart()
                            except (OSError,RuntimeError): pass
                        raise
                else:
                    settings.workspace_enabled=False
                    pbx.stop()
                store.mark_applied()
                return jsonify(ok=True,message="Configuration applied." if settings.workspace_enabled else "Draft saved. Phone server remains off.",
                               **store.public(),status=pbx.status())
        except ValueError as exc: return error(exc)
        except RuntimeError as exc: return error(exc,409)
        except OSError: return error(ValueError("Could not apply configuration. Check add-on logs."),503)

    return app
