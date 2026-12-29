"""Provider profiles. Account-specific values always come from the customer."""
import re

PROVIDERS = {
    'linphone': {'name': 'Linphone (sip.linphone.org)', 'registrar': 'sip.linphone.org:5061',
        'domain': 'sip.linphone.org', 'realm': 'sip.linphone.org', 'auth_mode': 'password',
        'transport': 'tls',
        'help_url': 'https://subscribe.linphone.org/',
        'hint': 'Free SIP account on sip.linphone.org (TLS + SRTP). Enter your Linphone username and password.'},
    'zadarma': {'name': 'Zadarma (sip.zadarma.com)', 'registrar': 'sip.zadarma.com',
        'domain': 'sip.zadarma.com', 'auth_mode': 'password',
        'help_url': 'https://zadarma.com/en/support/instructions/',
        'hint': 'Enter your Zadarma SIP login and password from Settings -> SIP Connection.'},
    'telekom_private': {'name': 'Telekom Residential', 'registrar': 'tel.t-online.de',
        'domain': 'tel.t-online.de', 'realm': 'tel.t-online.de', 'auth_mode': 'access',
        'stun_server': 'stun.t-online.de:3478', 'help_url': 'https://www.telekom.de/hilfe/internet-telefonie/telefonie/voice-over-ip-sip-client',
        'hint': 'Profile for MagentaZuhause residential lines with line-based or password auth.'},
    'sipgate': {'name': 'sipgate (SIP device)', 'registrar': 'sipgate.de', 'domain': 'sipgate.de',
        'auth_mode': 'password', 'help_url': 'https://help.sipgate.de/cloud-telefonanlage/erste-schritte/alles-fur-den-start-mit-sipgate/wie-konfiguriere-ich-mein-voip-telefon-mit-sipgate',
        'hint': 'SIP ID and password of the SIP device. Use custom profile for trunking.'},
    'easybell': {'name': 'easybell (VoIP number)', 'registrar': 'voip.easybell.de', 'domain': 'voip.easybell.de',
        'auth_mode': 'password', 'help_url': 'https://www.easybell.de/hilfe/telefon-konfiguration/ip-telefonanlagen-fuer-unsere-sip-trunks/antwort/asterisk-telefonanlagen/',
        'hint': 'SIP username and password from my.easybell.'},
    'fritzbox': {'name': 'FRITZ!Box (local IP phone)', 'registrar': 'fritz.box', 'domain': 'fritz.box',
        'auth_mode': 'password', 'help_url': 'https://fritz.com/apps/knowledge-base/FRITZ-Box-7412/42_IP-Telefon-an-FRITZ-Box-anmelden-und-einrichten/',
        'hint': 'Create an IP phone in FRITZ!Box and use its username/password. Use router IP if DNS fails.'},
    'vodafone': {'name': 'Vodafone (provider credentials)', 'auth_mode': 'password',
        'help_url': 'https://www.vodafone.de/downloadarea/EGF_Kundenanleitung_DSL_Webanleitung_140126_DVW_26.pdf',
        'hint': 'Enter registrar, domain, SIP user, and auth ID from your provider letter.'},
    '1und1': {'name': '1&1 (SIP credentials)', 'auth_mode': 'password',
        'help_url': 'https://hilfe-center.1und1.de/',
        'hint': 'Enter SIP server and telephony password from your provider settings.'},
    'o2': {'name': 'o2 (SIP credentials)', 'auth_mode': 'password',
        'help_url': 'https://www.o2online.de/service/router/',
        'hint': 'Enter SIP account credentials and registrar from your provider settings.'},
    'custom': {'name': 'Other SIP provider / custom PBX', 'auth_mode': 'password',
        'help_url': '', 'hint': 'Registering SIP account over UDP or TCP. Enter registrar, domain, and SIP ID from your provider. TLS/SRTP and IP-authenticated business trunks are not yet supported.'},
}
ACCOUNT_DEFAULTS = {'registrar': '', 'domain': '', 'realm': '', 'outbound_proxy': '',
                    'client_user': '', 'contact_user': '', 'from_user': '', 'transport': 'udp', 'stun_server': ''}
SIP_USER = re.compile(r'^[A-Za-z0-9+][A-Za-z0-9_.+~-]{0,119}$')
HOST = re.compile(r'^(?=.{1,253}$)(?:[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?\.)*[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?$')


def host(value, label, optional=False, port=False):
    if not isinstance(value, str):
        raise ValueError(f'{label}: invalid server.')
    if optional and not value:
        return ''
    parts = value.split(':')
    if len(parts) > (2 if port else 1) or not HOST.fullmatch(parts[0]):
        raise ValueError(f'{label}: enter hostname or IPv4 address, not a URL or SIP URI.')
    if len(parts) == 2 and (not parts[1].isdigit() or not 1 <= int(parts[1]) <= 65535):
        raise ValueError(f'{label}: invalid port.')
    return value


def resolve(cfg):
    profile = PROVIDERS[cfg['provider']]
    account = {key: cfg.get(key) or profile.get(key, '') for key in ACCOUNT_DEFAULTS}
    account['transport'] = cfg.get('transport', 'udp')
    number, provider = cfg['phone_number'], cfg['provider']
    client = number
    if provider == 'easybell':
        client = '00' + number.lstrip('+')
    elif provider not in {'telekom_private', 'easybell'}:
        client = cfg['auth_username'].split('@')[0]
    account['client_user'] = cfg.get('client_user') or client
    account['contact_user'] = cfg.get('contact_user') or account['client_user']
    account['from_user'] = cfg.get('from_user') or account['client_user']
    account['domain'] = account['domain'] or account['registrar'].split(':')[0]
    return account


def validate_account(cfg):
    if any(not isinstance(cfg.get(key, ''), str) for key in ACCOUNT_DEFAULTS):
        raise ValueError('SIP server and IDs must be text.')
    account = resolve(cfg)
    host(account['registrar'], 'Registrar', port=True)
    host(account['domain'], 'SIP domain')
    host(account['outbound_proxy'], 'Outbound proxy', optional=True, port=True)
    host(account['stun_server'], 'STUN server', optional=True, port=True)
    realm = account['realm']
    if not isinstance(realm, str) or len(realm) > 120 or any(c in realm for c in '\r\n;[]\\'):
        raise ValueError('Invalid authentication realm.')
    for key in ('client_user', 'contact_user', 'from_user'):
        if not isinstance(account[key], str) or not SIP_USER.fullmatch(account[key]):
            raise ValueError('Client user, contact user, and from user must be SIP usernames without @domain.')
    if cfg['transport'] not in {'udp', 'tcp', 'tls'}:
        raise ValueError('Supported transports are UDP, TCP, and TLS.')
    return cfg
