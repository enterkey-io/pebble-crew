"""Identify a tested native adapter surface; package metadata is advisory, not a gate."""
from hashlib import sha256
from importlib.metadata import version, PackageNotFoundError
from importlib.util import find_spec
from pathlib import Path

# Each complete fingerprint set was tested against its exact source revision.
# Display/package versions alone cannot authorize a native integration.
SUPPORTED_BUILDS = [{'version': '0.21.0',
  'revision': '29112bef099274229cadff79cdff7bf7b99c4b77',
  'server_requests': False,
  'files': {'../hermes_cli/auth.py': '98d96872425c1e4564fe6a5cc27731166266b1b6795d0187db1d42cf1c92b84e',
            '../hermes_cli/auth_codex.py': None,
            '../agent/credential_pool.py': '0936a509bb894915bd43bcd0df47140a5e4761e91f3cd6f16d8c936d2f7aa772',
            '../hermes_constants.py': 'b78449440ce5149c3896129f9ac309e2ebe70a265b5cae08b4316b7a6910f068',
            '../hermes_cli/runtime_provider.py': '955054a4ebac704dc7f8182dbe7431e03716d59bc80044c05da2bf8533590372',
            '../tui_gateway/model_switch.py': None,
            'methods_session.py': 'c4c0b3355be3ecc7f7fdf8ebcbd46fb3f360f9dded5ca9908f96ed0ce7e561d0',
            'methods_profiles.py': '3846fdf832e3abab7fb3d9b1eafba629da2fd96ff39f9471964490df1697dca4',
            'methods_groups.py': 'f72b3b1768834e276377ed68e2b7efab3d75693da45c22ac06c8be920c19e94c',
            'methods_prompt.py': '01da1128c98ed1f36928a242e447fb42f40a2d0c385a98c1f4c7f6cc756d4b8a',
            'entry.py': 'f46a94f266c1999dc03a3c17c48a25f34f21403c1b1e57b996855c44e0de3e04',
            'server.py': 'e264c1c7cc2e99051c1e36f4019dd29b739d5b7f1c61b8e364f87ad6039d1900',
            'prompt_turn.py': None,
            '../gateway/hosted_rooms.py': '536ac8ce499bdfee2aae6bfcf0e12d3d8d3034fa43dc4a2ab110908a41ec5dfc',
            'methods_tools.py': 'c8bb48e3856dab38a452e9a53e1b30a054925689bccb44ec6a896d16ab88e0d2',
            '../hermes_cli/plugins.py': '63cef01ae81a23c859170d36860c9ac257f320266a88640a8b9690952728bba6',
            '../hermes_cli/plugins_cmd.py': 'fd358229934333bd61c3c9a20e52109ef7e2b78764d6e569badbb127c482a3f0',
            '../hermes_cli/config.py': 'cbce38a2aeed3838dc768d69ee0b31278a211f64bfec66bf786f571c775b3730',
            '../hermes_cli/profiles.py': 'edeafa558cea28cc42ce4e80a21489a3176454a48bae9f767d8c179b954e0981',
            '../hermes_cli/skills_config.py': 'ee053b8474d3038281a765d9817c8606b294e1c6e700239bac10fc3c842e7aaa',
            '../hermes_cli/web_routers/profiles.py': 'f085ec08a6baab407aa238399e93f501b94ce71896d68dd16bb5d3607f523b7c',
            '../hermes_cli/web_server_mcp.py': None,
            '../hermes_cli/web_server.py': 'c56b2f4605f0858704463a4f8ed8f3e44b56bba0f53b0e1839c33a537b4b16f4',
            '../tools/bot_mode_dm.py': '5670404db997c1e4f783ffb27eb07460888910580e05f95052b52ca8d10ff9dc',
            '../tools/mcp_dashboard_oauth.py': '5d4c802cfbac15bcb41340556f71626a1b2a543915006423ec6e5f9b30a1fabb',
            '../tools/mcp_oauth.py': '0cf8740181d06f487fba64e52d98590b92f2e4934c2e635be89caa6d5c39a988',
            '../agent/turn_context.py': '86a4f6c61183167850046b025a8f5c7b8601fb910f8a9ee464535afccc541c06',
            '../agent/turn_finalizer.py': '584ade4613a11565c2ccd48546327adb9682f58ec70ace9d02921c3c240c14d5',
            '../providers/__init__.py': 'eb55ccb80726aa2d4c8f1294a4ca8fdab82fc6f34b8c374b423b821d8012980b',
            '../hermes_state.py': '696fd2d37d66a599228f5b1be5d5b76423b744149c83a2fbd59bf3f45a5f3891',
            '../hermes_state_messages.py': None,
            '../hermes_state_search.py': 'cc7585afd1397240ce82ddcaec7d43a0b21e4871659ff8a50a386dccb582e41d',
            '../hermes_state_compression.py': None,
            '../hermes_cli/profile_identity.py': None,
            'prompt_attachments.py': None,
            'session_history.py': None,
            'methods_display.py': None,
            '../hermes_cli/web_routers/display.py': None,
            '../hermes_cli/dashboard_auth/ws_tickets.py': 'b66e29a067002ad8a345b49281d30c75d6ec2bb177d58214611db66925bb4429',
            '../tools/bot_desktop/runtime.py': None,
            '../tools/bot_desktop/lease.py': None,
            '../tools/bot_desktop/rfb_filter.py': None,
            '../tools/bot_desktop/resources.py': None,
            '../tools/react_to_message_tool.py': '7ec695caadde5479519d6a61b3e8ab9bf7dfd36befdf4e1722e3a5a26ef49fcf',
            '../tools/desktop_ui.py': 'eb196c21ddbb55f49fe68d37cb6655487cb22668a628f8fe167da9f59958386b',
            'methods_config_set.py': None,
            'session_notifications.py': None,
            '../model_tools.py': '5227bfe30f7c3f6eb20d064f648420138031e038d38eac2829d25b749739ad11',
            '../tools/voice_live.py': None,
            '../hermes_cli/web_server_profiles.py': None,
            'agent_callbacks.py': None,
            'server_requests.py': None,
            '../hermes_cli/credential_lifecycle.py': 'eaa2b43724c0e0aab2d7082d73546b611e1ce5b205686113c48cd3877dee2a82',
            '../agent/secret_scope.py': '51d91d280ef05d59c0c450dbfaecd6f50b314a4ff75614cb23b5288a308c645d',
            '../tools/tool_backend_helpers.py': '764d1319d008b154f4b3182712efcdcbebb3e32344a8507ed87dfd10dd75d0eb',
            '../hermes_cli/main.py': 'd635411b110d3a8b26a6298ae90b50ac4bc4b9fd83597afc6fb4b29f05ba1eb5',
            '../cli.py': 'f2c87c8fb552a12face2866869fe671c070983a169c35f953094ff1014a654dc',
            '../hermes_cli/cli_single_query.py': None,
            '../hermes_cli/quiet_single_query.py': None,
            '../agent/turn_author.py': None,
            '../tools/bot_relay.py': '693dcf6525f97f2db5085854d9d7fef196a3bff9a03950c88a23051848fc3794',
            '../tools/environments/local.py': 'ec7fa8cb2f0a0b39f187e18c146a166ee12ed2be3d0a7a66d55ae36a66d28862',
            '../gateway/session_context.py': 'b68908ffec7891b12080933a4d50a63d449479a596335c2579776c6e545c4500',
            '../hermes_cli/middleware.py': 'cae867efa6a5b3c80675f9d7571fb56cea7519a44364bfc9c938c3e5c6f4d5f6',
            '../agent/tool_executor.py': '5aff6c7e95a280adc5124e7c1f1019b54984b8e7091db48bac35ad5bc2387813',
            '../agent/inline_tool_executors.py': None,
            '../agent/agent_runtime_helpers.py': '9164dac169ce580d2de3396885c0959c5660620724f01509416ff2136df890e2',
            '../agent/memory_manager.py': 'a706285f0bbad1cbca57c2c1cf5151ec3fda04e586210333eb6639966b956639',
            '../agent/memory_provider.py': '902e061d33b372cc28facd8c7bf7fe032aacda3f17ea1e4107fea9fd01885335',
            '../hermes_cli/cli_agent_setup_mixin.py': '9468750e93f13a9579cbfea9384ed6d6935ca3bae7a8b89384588f2555c45328',
            '../hermes_cli/cli_init_mixin.py': None,
            '../hermes_state_schema.py': '4093651a0861a6c6108ccca39db3453317a27720bb1374967022ef653ef2436d',
            '../hermes_state_common.py': 'fa07edf0fc394c7a28c68165dd45b974d21dfa2a0da7c3416d6d7ba85fbf2799'}},
 {'version': '0.21.7',
  'revision': 'af0cd4df34c73e41bcfcfa46c4081d1d83bdc81a',
  'server_requests': True,
  'files': {'../hermes_cli/auth.py': '08faf2e02b5364e83b309a93196d9e427af0762f58d15d9ca4cc11a6c7ced61f',
            '../hermes_cli/auth_codex.py': 'e821a11d699d954a96c11c5e5637f1627573c00894bdf762667aa1bd3d3e29d8',
            '../agent/credential_pool.py': 'ffedade48aa2b12599f2804a24614e9205c3a158eb5e8093ae604465e218675f',
            '../hermes_constants.py': '93ce6412ce69ce1dda0607d98b339d5e622f135ec79ecaa2e6352a26783a3daf',
            '../hermes_cli/runtime_provider.py': '44d2b73d5136cdaaa9bfeb4763b36a137ed74efcaf01f11c43a6f263d4e8cb19',
            '../tui_gateway/model_switch.py': '264a2296a1c125169845df552b4baf22bc9355e6cb9c7f9bfa5139be7ed1a8e5',
            'methods_session.py': 'c1276744175bc4b7ba9e5b400d0334d551e1b5c526b2e1bd71a2786e0a39b669',
            'methods_profiles.py': 'a60c17e15ed84d3aa7c7523fab226b793f0b573888feba3476350ae926be0991',
            'methods_groups.py': '902f79272a8cb391de9f25a2c2acd0d5dbbeaf31654f55e410d36536d77cfce2',
            'methods_prompt.py': '7307dba5aa1df597c99c551b4f344d0e292141e0e6c45f3c3fa2daddb0dbeee9',
            'entry.py': '2d49339eb0b53b9f24243e886c56722ee055335aeae1d19dfc0896cf7b5223bf',
            'server.py': '5e51f2b4ad33af95044be68a001d0ae66948d8c116fe8ff28a8e70b378ca3be1',
            'prompt_turn.py': '11cdd2bd0eaae1e044582c25ef56ee74982c851c5a8cadde0d5cb3961ffa5865',
            '../gateway/hosted_rooms.py': '51c75938d01441e4fceb2fe5f03a9f7e32b53da2c36ab05f20de2405fe19235c',
            'methods_tools.py': '0e98daa609159ac0d7abc45c7d450429f29cbaf7aa5c96d712b1aeb141d7f130',
            '../hermes_cli/plugins.py': 'f5a1c27a22025984bbf956b58154ce23914592307bd945d7a1c0167cc443d771',
            '../hermes_cli/plugins_cmd.py': '25d5f8eb93a125aa13baf43792719d9efec5dda05eb5a8da5a20647b182936fc',
            '../hermes_cli/config.py': 'a469923872fc1e4d905089bb4cc4af5c8cc4104f9f72a159656205c07cdb80ef',
            '../hermes_cli/profiles.py': 'a87c2cb824cbf0f10fb618c282612d0f9263798a9e7962e9223984de05b65c94',
            '../hermes_cli/skills_config.py': '1ee71a1c3d066e57a80eeda67539242d5406dc8cfe45c50edd2ebe7e16a94ee5',
            '../hermes_cli/web_routers/profiles.py': 'd4206f10b6114e7cd8ac1d049a8f69592c7ac83bd8cc473e0c384bc3030fbf14',
            '../hermes_cli/web_server_mcp.py': '5c6fc24bea98f504d9b246aa3bbb3ef064d4585848c74ba3bb1bd0d50c2c9811',
            '../hermes_cli/web_server.py': '14428aa34d4297b81f7dbeb7e8fe2abae0e205a3356d9e341eb22d457ae2e55f',
            '../tools/bot_mode_dm.py': 'f460093a1b91a9eff6152066df6117743cf5d8111ef86f909dd4e52b86d57386',
            '../tools/mcp_dashboard_oauth.py': 'e05456bcd667771f50a7426d18562de2ff063046e73c0afb4fa595a87232f4f9',
            '../tools/mcp_oauth.py': '21f6f2ecbfe2a5a913be9a475704be3c5c69e31a4befa633ce00866aed207cbb',
            '../agent/turn_context.py': '7f22179bf7db0cc3009f24422750e3ec729f0ad4f7253705fd3df3116c75fb3d',
            '../agent/turn_finalizer.py': '9000e17a4a0dba03b1d97cc10fe4184addcca685520ca0c9e6c6ef2cb97d1f25',
            '../providers/__init__.py': '796d3ee0ed3aea06afc21525ec19dc39f17091845fa1e3f9be485acaa058423a',
            '../hermes_state.py': 'b76fc6af3b7f37ee1de1be62379acb08d56069796eaf3bdf253a480be704e578',
            '../hermes_state_messages.py': '5d81a781e61650d04e7d239fae5a59d1aa65632a029b1e14ad9ccb113de93a62',
            '../hermes_state_search.py': '7cab568123f0a11d3b715a1d3fc03e41589cbc40b0e24ae2e7442d6d574f27c2',
            '../hermes_state_compression.py': 'c87bc6345599025e60527428cfddabf9dea8b4584c06e833cb0a2463b954b05c',
            '../hermes_cli/profile_identity.py': '4e5932710a34fa4fc2439ba8b1dfcf75789dfbd2ef26df22074b2e3b6b5b244c',
            'prompt_attachments.py': '212f9a54f67db491a3ef9a7e046bcd4483984f898c05f79a52a6b6ef3284cafa',
            'session_history.py': 'd65e4ef58c2ffd2f84c7aa6312bc4a4d691c7e6b45f18e9ee67e7ce5fa8e193f',
            'methods_display.py': 'b7329a48665d1129f0637250b5facfd4ac2a6735c0d45f8755dbfcc134107849',
            '../hermes_cli/web_routers/display.py': '107bb711192e5d1d6b98dac57ff52b0e0153e4323957aa12ff7e1bff23cc89e2',
            '../hermes_cli/dashboard_auth/ws_tickets.py': '32f8084eb7c0a3dd98c345ee5bc3af974dcbc2f6e671c280026e3a0800c0d3f5',
            '../tools/bot_desktop/runtime.py': '3bb92ff82a31367dec03426b7ed2215c8f34fa8dbcaa9b84ac091ac8276c2884',
            '../tools/bot_desktop/lease.py': '6c49998bed955a236ca90bef1975352a09ae38acb7cb18115fed81c2129a21b9',
            '../tools/bot_desktop/rfb_filter.py': '3e7b31584072f82b0a003f7bcc50b30f42cfab3080301e2c4766de384753f1da',
            '../tools/bot_desktop/resources.py': '5192588306765143fb9037f18ccad3da4c435b17cd07ccb74bdaf2079910e398',
            '../tools/react_to_message_tool.py': 'ed463604f5b2745a3bd9be943cf2678ad86bec39522fef7180da3cfced64f1cf',
            '../tools/desktop_ui.py': '85f98b129953caea991d0b9630d433aef825a543671b6345bbb992b88d6e0f94',
            'methods_config_set.py': '82d5776f2b376112a257bafef642cd6fefdbe4c46d874a52afed27d7c3f2bcf3',
            'session_notifications.py': '3db259fe8d5bbd0a8a9cd5b455304d37f4d434befbaf4e28d41918e8854e65d3',
            '../model_tools.py': '872ca571c17379c8df19c0bcf639919bb0cb3a2706efc08e4dc6a1f3d8789662',
            '../tools/voice_live.py': '9aa0e34b21e26a8c7762bc47de1202803f276c87db665965910032ec894d2446',
            '../hermes_cli/web_server_profiles.py': 'd5a8fdd14de5ad5ce88ab263fc1068bebf2e1692d5a06c8f4f7af6b2024c54b8',
            'agent_callbacks.py': '5d0e901e199ecd807c7d9a8a079ddc7e309e373efed96889f425d8bbdf1df2e1',
            'server_requests.py': 'f1c3e234ac0adea06a831d410db6b579987208080a978ae8b807b8e727fad841',
            '../hermes_cli/credential_lifecycle.py': 'dd8d4ca3e4b31285a376abbeed902ef52a5134abf2075077e90a81cf03585a87',
            '../agent/secret_scope.py': 'e641d7e811d988cb25140005b61d44a82829f0957dd52b8a79c3c9915da80cf2',
            '../tools/tool_backend_helpers.py': '238d2ad2fbfc9f8d5621e7b6ab81990832498d50c766851277323cfefc3a76a2',
            '../hermes_cli/main.py': '577f849585f0c6cf7e29666592810ad9abfba55427ba781f72fb84fee835e80e',
            '../cli.py': '04e9c76fc5596766d4fad1f28a1583ccbc0f9709371dd8a5f60ab91b34105ebb',
            '../hermes_cli/cli_single_query.py': 'e04e0d839c6382c706b7e4fa52b56dab01a82c1df3bd48787093ae270051b9f4',
            '../hermes_cli/quiet_single_query.py': '4d905f1846495dda6994a4da5ba932e2115085b2a7cc0990899408e768c5f567',
            '../agent/turn_author.py': '147ee5f275cfd164e3ef1f00643c0fac53a5faf8fa5db89051710ae394b0939a',
            '../tools/bot_relay.py': '1f2408a68df3aec034b07dc862eef9dd41ac2a7c19729cd2e8cb33847fdb3bdb',
            '../tools/environments/local.py': '0d2beed8699b7c2e38ba1a3982285c7e69c5a5d80c465d88ed4f05e7258cff28',
            '../gateway/session_context.py': '76cb6383168db1c6fd8f70f963e1436b101a9f810f13724cd812bf57a777dbe2',
            '../hermes_cli/middleware.py': '3745ad211f365554a3c070083dc39d3ff9b6cdc93965f13d8796918433ec2328',
            '../agent/tool_executor.py': '8b145fbc70936f028f18e59cb7f9c8723fc992a067fe068f06e7f9f876e9c679',
            '../agent/inline_tool_executors.py': 'ac7ab5c97b070575ab8ecccd6d960b0a418cd4197fed38b764ebc714e880760e',
            '../agent/agent_runtime_helpers.py': '295bd0adcb698ddeb87966f77a79ef1c8016702641db401bfe692ffb63e0dd49',
            '../agent/memory_manager.py': '1df39a53f534a21695ae22fc767245d354b0266da99c28d94fd2b65a5d826ad7',
            '../agent/memory_provider.py': '2d62ab1c2b0de88dd7b4dd4ef87068adc8717800833930782785974edf3ff616',
            '../hermes_cli/cli_agent_setup_mixin.py': '089b319c19146eee0cdb61046a4defed45152276544617bb2a41ccfab6a2f8da',
            '../hermes_cli/cli_init_mixin.py': '8bae4c0f12fb6ef31001cb7a54e63455c9c136e9bb87fe8e920007995730d459',
            '../hermes_state_schema.py': 'ca5f5b7dacc6f0a9401657e1cd4a41b272b0c189132aeec888d35857c2feebb9',
            '../hermes_state_common.py': 'b0f89a8b208f178a97057c820df8fa57689826e006fb9345a38320587b0b2bde'}},
 {'version': '0.23.5',
  'revision': 'd3e37f7dc93dd91717a3710d8c5b2532fdae44b5',
  'server_requests': True,
  'native_host': 'serve',
  'files': {'../hermes_cli/auth.py': '7681ea3bdd928f6ec3596cbe6a3e1f1a5f69e68145e0fea490e15f5326e471a5',
            '../hermes_cli/auth_codex.py': 'ec01b7d2f5eace324067c4836f5828de1df8d0894d1494e4eccc4a7e31729086',
            '../agent/credential_pool.py': '27baea0e7656b325099d4af853322c74d9d41ac17b1b49396a3499818e4acabc',
            '../hermes_constants.py': '5039f39aa6519dcb8920ece46c996a2338041c3118d489abd46cccc2292ee318',
            '../hermes_cli/runtime_provider.py': '17d7125e9d78fc4b23268e65e2210ef6f1572c42be88a308215c17d33a41570f',
            '../tui_gateway/model_switch.py': 'cf12e9e5b00b76507b369495c993eb323f6d845b0bca088ca36612a5a737e300',
            'methods_session.py': 'e68c42d49fd6bb75703e96415afc00acab1b90fe25e3c571ed03fcfb73217f03',
            'methods_profiles.py': '44f343bebed50992c5f27938d4f1d0b3488b95ce286e5b45f3d29d33a82b13f3',
            'methods_groups.py': 'bf32966569bf1f1e3b5281df146b25ea1255400634e419143e2288ce2a9a58bc',
            'methods_prompt.py': '3e700b418a6e22f5036f936aa99989f251ab021060aaede2ba47f39df21d335c',
            'entry.py': 'bf58e831d312ac5766010ceaadbff20dd751f2c20b6fa9453a333f9f4446a97b',
            'server.py': 'c2fdb2471d0428339928bb2a936ce01cab262fb6d5700e1ef4477f402a0b875a',
            'prompt_turn.py': '55578951277e71db35e8743dd1020945751da64dc532daee49acac70b736c997',
            '../gateway/hosted_rooms.py': '214980149d982b9262bfcedbc309a623ad252116d9ff05a5ce6e0ccff5428fd1',
            'methods_tools.py': '85f4c99e682bbc35edbbba5bfb3ff22f2fd1db20f8d076e5cf32bafd1cd85d5b',
            '../hermes_cli/plugins.py': 'ec1b7e83e474856620ae97f8042c909be4254de0b08801db70fa010a9ede1b92',
            '../hermes_cli/plugins_cmd.py': '14bdb9fbe62d8451158945d8e1c36423eed12038ce61498aec9d1230ed334e76',
            '../hermes_cli/config.py': 'abcf0f8fa19592eef8f9362867068b3b42ef37fd39506b150d107fa401826be1',
            '../hermes_cli/profiles.py': 'eb3fe610730cf7f3ed524c24accfcac6cd1ad881a2fc51a69557ae82ece810d8',
            '../hermes_cli/skills_config.py': '1ae57ae896fc5d276919b870a37d436e4b593ff1a19c059f7c07931a7af8c072',
            '../hermes_cli/web_routers/profiles.py': '3d6648550bc34bac7b27c7e62c941f2c111ffca6d9b0fa63bc6d63803f4e3163',
            '../hermes_cli/web_server_mcp.py': '9dff4c9dc6e08ff791ccbad7af2c40ab46ead404c12c7c2d2f7f98af3d6170d5',
            '../hermes_cli/web_server.py': '1f1756b00509fcabf8234fc88a2bde3d742b44a68dafd183c5fc1985c66ba8a7',
            '../tools/bot_mode_dm.py': 'a1e90180fc6c77b3f74edc8c981274c07c538b6d240d04de8c1989af6c21150a',
            '../tools/mcp_dashboard_oauth.py': '7c0c7acb1226cc26377a4d78284d0a4b7abf76d26daeb30c7c1fa2c0188c110d',
            '../tools/mcp_oauth.py': '17e31f1fffc8bbf0303cd6a7fa7a93f8d4577087151c52c9d60cca2aab7a58e3',
            '../agent/turn_context.py': '9935a825c587d1c5ea9f96e64a0083a3c965e9d7a9d79834d41ca5fde6d0337d',
            '../agent/turn_finalizer.py': '0b56537bdc81fbc43ef71fd134bd333478377561e18bd540225099e4fada12e8',
            '../providers/__init__.py': '6ffbfaafe1033c00811472b78bbbe0d5e6d35e3fcf3217870f652b0bcc2274e1',
            '../hermes_state.py': '55373fae961fd8b1d928d0e6dfe0fd5d9ad5588ae3e154b432f9ab9440c003e9',
            '../hermes_state_messages.py': None,
            '../hermes_state_search.py': None,
            '../hermes_state_compression.py': None,
            '../hermes_cli/profile_identity.py': '84e14513a7cbdec5fb633297bf9f8b7ec31e4e377f5829e6b8302e926095d03c',
            'prompt_attachments.py': 'c521ffb4b0bd79e05515f00c07f70299de8aede4900e4ed4f4da6a0d87ba04ef',
            'session_history.py': '40b457179797a74cc5ae3cf122770130e6072ad6ae685ccf05ff71da1f4d2da9',
            'methods_display.py': 'abfeac0184879dfa019068f5d3857ebc408576eeaf1bebdf087090cd204652a6',
            '../hermes_cli/web_routers/display.py': 'c3a0915a680ae2f13c67bc788e067d862b382c41952f0b234e71e6f75bcafdd0',
            '../hermes_cli/dashboard_auth/ws_tickets.py': 'c0a1a63623df7c7291d06a85c18f583ab112fa8b73ccc6359bbdbbd938f376a7',
            '../tools/bot_desktop/runtime.py': 'd52178503bc241a680db8760027c952e9d62cd5de095a4d127295da70eded902',
            '../tools/bot_desktop/lease.py': '3b2224a54aa7317997098e5419a25cea1ec9668e86cb521fd47161407fc4af6a',
            '../tools/bot_desktop/rfb_filter.py': '3e7b31584072f82b0a003f7bcc50b30f42cfab3080301e2c4766de384753f1da',
            '../tools/bot_desktop/resources.py': '5192588306765143fb9037f18ccad3da4c435b17cd07ccb74bdaf2079910e398',
            '../tools/react_to_message_tool.py': '344fb14e8e0cdb9788c35bfab16280bd18c41f2a284c3a66c84d35f4a4001003',
            '../tools/desktop_ui.py': '98bda8b679b976d43225111fa9aab5edce408387a721f09d7e2080e58e9bae2c',
            'methods_config_set.py': '2ff0bd4dd9c88050ffaacbb3d7b24a3343b12b2c7f93c793a12843f3ce450333',
            'session_notifications.py': '9e4b2d1e8986af881fce4a6ff368ee14f49a5ce8e461942c407972cd3aa53e5c',
            '../model_tools.py': 'a62d2ac80ab2ec358bee75071228aee50e62c0dbd600a05a3cb5f2cf108ef267',
            '../tools/voice_live.py': '9aa0e34b21e26a8c7762bc47de1202803f276c87db665965910032ec894d2446',
            '../hermes_cli/web_server_profiles.py': 'b0030c6a873d280ab7bfeb8931e27eb04e4a84e1e8c2aa85f03ad9e365aa6784',
            'agent_callbacks.py': 'f0bf43e2bfc2205b589946cfce44c57c4e1354d55d1b3fa2e26ebb1c80c61086',
            'server_requests.py': '04b0fc8f1302ec1efcd36027f155f64dd8654bda5576ce4c37667a7e47eccadd',
            '../hermes_cli/credential_lifecycle.py': '8a6d135dc89594f1b9933a18e85ae20957b7c084f0297ff52c3b0dee71f3bf4d',
            '../agent/secret_scope.py': '6dee58a02152de57f3b1147906fe8f80ec1612f5d8bda6b79fa6f439adcf4431',
            '../tools/tool_backend_helpers.py': '079fc18f446914d256bd0984ecdb3af3a69eea4707a681808cf49a97a9c00a1e',
            '../hermes_cli/main.py': '89b443a578c40e7f365e22c320af2acda549807b94b8738ce278aac2b8bfaee1',
            '../cli.py': 'f15639d9cfa2faa6702c34f1d66393974b8d97566a88d42203043cf294d1974a',
            '../hermes_cli/cli_single_query.py': 'ee524db7ce7c6ff1e5e79a8ff47c3c0e8c6b72e37a55364231b9d6e29c6f9903',
            '../hermes_cli/quiet_single_query.py': '2af3c6dfb2e8b49764ccdfb5865a6915cf78822d2edd1df47a0d5d74bf4d062a',
            '../agent/turn_author.py': '8ced324eb7c51040b52f79dcd2e66b9fddc5f1fb6c7c1333cffbda59f62440b3',
            '../tools/bot_relay.py': 'a2686e86dca16dde62f04f35330cfaab88f1665ad1d316d3e6aa5a953ab19b48',
            '../tools/environments/local.py': '0317f6b42f11e8bb268859fe2ea791fdb12f0c1cd81c6a7c4d7504068c6d98da',
            '../gateway/session_context.py': '4b25540a8dd94898dcabaf2914adf7f9256624fb782f8987814702667fc262de',
            '../hermes_cli/middleware.py': '1fe2e27888aab268f5938b3efc33cb70cd137443c6dea1587c37bdb370b66a2d',
            '../agent/tool_executor.py': '70d085fb1c2e164a4713fc68088c02811f5a5cd36c65ac32c1ec963508433fdd',
            '../agent/inline_tool_executors.py': 'e4549d5f6720611feeaee33cfa20529923de5e114e904ae0d6f8867cab2c0933',
            '../agent/agent_runtime_helpers.py': '9954b8c89a880842e97eaeacf53bd5683b0d2f321f3ac2846494f35160ba6605',
            '../agent/memory_manager.py': 'ee189171986723631f0d49b0065cf0e32b6d97c7eab74f9532ad908c30309919',
            '../agent/memory_provider.py': '46f7073c312fcfdbc9538bdc280b7b180410755a7b0de896d7c2f83410850f05',
            '../hermes_cli/cli_agent_setup_mixin.py': '9ee7a457fb3af1d855396efb6c24bf2369f940f3b81aeb8f66be5dafd142b920',
            '../hermes_cli/cli_init_mixin.py': '8d3e69fc70b705cd51a14ca2c785355beb2081a42edcfe4bed7320ac32ff0ff4',
            '../hermes_state_schema.py': None,
            '../hermes_state_common.py': '16451a3228ffca1b769a86e5e9680c62aa9c6fd65af1d3d99f86942c15ed8e41',
            '../persistence_assembly.py': 'c8e2502953355e25f0aa8b51da02d609c60f436e8aefd204f2b343849fc7d1c1',
            '../persistence/conversation/sessions.py': '1ca4e59ee1bf3bfa753f761697d6f04575d3ff16ad4d3fda13566506e730aff8',
            '../persistence/conversation/messages.py': '0f8df6c95602b1d21b36790af737cc2fe28bb4b7b6b1a1e2cc72be50d24638c8',
            '../persistence/conversation/search.py': '26499e1861080d41d917214806c0c5de1fcb808ccf662e9c5e8b79ddb0ef6bf0',
            '../persistence/conversation/lineage.py': '7dae94eff85291622016525064fd3db15eee44bab8b5fb116e83f1df78a5ee6e',
            '../gateway/session_group_controls.py': 'b8cd03afa759e9dfffda4531c01a4c59d2129e27e2191cc3ea215b17a0088ee0',
            '../gateway/hosted_rooms_gateway_import.py': '899a682578f6ec4865283a9fe695a3fb8f5f2da754c3536b2a396f7a3c72458f',
            'methods_groups_forward.py': '7231e0c12131fa7f37a1809cade700de4f08da657d7b2c8eefdac67846528265',
            'ws.py': '9e2583f00e9255b7336269cbf078f0756ed79f9ddb9af0b6f55b58e656471f6e',
            'rpc_dispatch.py': 'aca66ba15d11fb8367d5d2bfc8dc640cd165deb176ab610c79fc3401109a0249',
            '../hermes_cli/web_server_app.py': '4499c023f2441c44400a5863e6b452e3382cd6cb0137f1ee75cd80efdc55218d',
            '../hermes_cli/web_server_session_token.py': '860fc60d3c2ed276ee259e7931261b190e6ac21ef8720986d6eb9b0e7c082b3a',
            '../hermes_cli/gateway_runtime.py': 'db535ae1fa66516c447e389436f783759d101816f631516728b58f930456c33c'}},
 {'version': '0.23.5',
  'revision': '944c2bc634330a7ce97d125afe24e114b8937dc3',
  'server_requests': True,
  'native_host': 'serve',
  'files': {'../hermes_cli/auth.py': '7681ea3bdd928f6ec3596cbe6a3e1f1a5f69e68145e0fea490e15f5326e471a5',
            '../hermes_cli/auth_codex.py': 'ec01b7d2f5eace324067c4836f5828de1df8d0894d1494e4eccc4a7e31729086',
            '../agent/credential_pool.py': '27baea0e7656b325099d4af853322c74d9d41ac17b1b49396a3499818e4acabc',
            '../hermes_constants.py': '5039f39aa6519dcb8920ece46c996a2338041c3118d489abd46cccc2292ee318',
            '../hermes_cli/runtime_provider.py': '17d7125e9d78fc4b23268e65e2210ef6f1572c42be88a308215c17d33a41570f',
            '../tui_gateway/model_switch.py': 'cf12e9e5b00b76507b369495c993eb323f6d845b0bca088ca36612a5a737e300',
            'methods_session.py': 'e68c42d49fd6bb75703e96415afc00acab1b90fe25e3c571ed03fcfb73217f03',
            'methods_profiles.py': '44f343bebed50992c5f27938d4f1d0b3488b95ce286e5b45f3d29d33a82b13f3',
            'methods_groups.py': 'bf32966569bf1f1e3b5281df146b25ea1255400634e419143e2288ce2a9a58bc',
            'methods_prompt.py': '3e700b418a6e22f5036f936aa99989f251ab021060aaede2ba47f39df21d335c',
            'entry.py': 'bf58e831d312ac5766010ceaadbff20dd751f2c20b6fa9453a333f9f4446a97b',
            'server.py': 'c2fdb2471d0428339928bb2a936ce01cab262fb6d5700e1ef4477f402a0b875a',
            'prompt_turn.py': '55578951277e71db35e8743dd1020945751da64dc532daee49acac70b736c997',
            '../gateway/hosted_rooms.py': '214980149d982b9262bfcedbc309a623ad252116d9ff05a5ce6e0ccff5428fd1',
            'methods_tools.py': '85f4c99e682bbc35edbbba5bfb3ff22f2fd1db20f8d076e5cf32bafd1cd85d5b',
            '../hermes_cli/plugins.py': 'ec1b7e83e474856620ae97f8042c909be4254de0b08801db70fa010a9ede1b92',
            '../hermes_cli/plugins_cmd.py': '14bdb9fbe62d8451158945d8e1c36423eed12038ce61498aec9d1230ed334e76',
            '../hermes_cli/config.py': 'abcf0f8fa19592eef8f9362867068b3b42ef37fd39506b150d107fa401826be1',
            '../hermes_cli/profiles.py': 'eb3fe610730cf7f3ed524c24accfcac6cd1ad881a2fc51a69557ae82ece810d8',
            '../hermes_cli/skills_config.py': '1ae57ae896fc5d276919b870a37d436e4b593ff1a19c059f7c07931a7af8c072',
            '../hermes_cli/web_routers/profiles.py': '3d6648550bc34bac7b27c7e62c941f2c111ffca6d9b0fa63bc6d63803f4e3163',
            '../hermes_cli/web_server_mcp.py': '9dff4c9dc6e08ff791ccbad7af2c40ab46ead404c12c7c2d2f7f98af3d6170d5',
            '../hermes_cli/web_server.py': '59c5c20b294c13f65edb12c079b49be006e419df45a9408460e8863132b64346',
            '../tools/bot_mode_dm.py': 'a1e90180fc6c77b3f74edc8c981274c07c538b6d240d04de8c1989af6c21150a',
            '../tools/mcp_dashboard_oauth.py': '7c0c7acb1226cc26377a4d78284d0a4b7abf76d26daeb30c7c1fa2c0188c110d',
            '../tools/mcp_oauth.py': '17e31f1fffc8bbf0303cd6a7fa7a93f8d4577087151c52c9d60cca2aab7a58e3',
            '../agent/turn_context.py': '9935a825c587d1c5ea9f96e64a0083a3c965e9d7a9d79834d41ca5fde6d0337d',
            '../agent/turn_finalizer.py': '0b56537bdc81fbc43ef71fd134bd333478377561e18bd540225099e4fada12e8',
            '../providers/__init__.py': '6ffbfaafe1033c00811472b78bbbe0d5e6d35e3fcf3217870f652b0bcc2274e1',
            '../hermes_state.py': '55373fae961fd8b1d928d0e6dfe0fd5d9ad5588ae3e154b432f9ab9440c003e9',
            '../hermes_state_messages.py': None,
            '../hermes_state_search.py': None,
            '../hermes_state_compression.py': None,
            '../hermes_cli/profile_identity.py': '84e14513a7cbdec5fb633297bf9f8b7ec31e4e377f5829e6b8302e926095d03c',
            'prompt_attachments.py': 'c521ffb4b0bd79e05515f00c07f70299de8aede4900e4ed4f4da6a0d87ba04ef',
            'session_history.py': '40b457179797a74cc5ae3cf122770130e6072ad6ae685ccf05ff71da1f4d2da9',
            'methods_display.py': 'abfeac0184879dfa019068f5d3857ebc408576eeaf1bebdf087090cd204652a6',
            '../hermes_cli/web_routers/display.py': 'c3a0915a680ae2f13c67bc788e067d862b382c41952f0b234e71e6f75bcafdd0',
            '../hermes_cli/dashboard_auth/ws_tickets.py': 'c0a1a63623df7c7291d06a85c18f583ab112fa8b73ccc6359bbdbbd938f376a7',
            '../tools/bot_desktop/runtime.py': 'd52178503bc241a680db8760027c952e9d62cd5de095a4d127295da70eded902',
            '../tools/bot_desktop/lease.py': '3b2224a54aa7317997098e5419a25cea1ec9668e86cb521fd47161407fc4af6a',
            '../tools/bot_desktop/rfb_filter.py': '3e7b31584072f82b0a003f7bcc50b30f42cfab3080301e2c4766de384753f1da',
            '../tools/bot_desktop/resources.py': '5192588306765143fb9037f18ccad3da4c435b17cd07ccb74bdaf2079910e398',
            '../tools/react_to_message_tool.py': '344fb14e8e0cdb9788c35bfab16280bd18c41f2a284c3a66c84d35f4a4001003',
            '../tools/desktop_ui.py': '98bda8b679b976d43225111fa9aab5edce408387a721f09d7e2080e58e9bae2c',
            'methods_config_set.py': '2ff0bd4dd9c88050ffaacbb3d7b24a3343b12b2c7f93c793a12843f3ce450333',
            'session_notifications.py': '9e4b2d1e8986af881fce4a6ff368ee14f49a5ce8e461942c407972cd3aa53e5c',
            '../model_tools.py': 'a62d2ac80ab2ec358bee75071228aee50e62c0dbd600a05a3cb5f2cf108ef267',
            '../tools/voice_live.py': '9aa0e34b21e26a8c7762bc47de1202803f276c87db665965910032ec894d2446',
            '../hermes_cli/web_server_profiles.py': 'b0030c6a873d280ab7bfeb8931e27eb04e4a84e1e8c2aa85f03ad9e365aa6784',
            'agent_callbacks.py': 'f0bf43e2bfc2205b589946cfce44c57c4e1354d55d1b3fa2e26ebb1c80c61086',
            'server_requests.py': '04b0fc8f1302ec1efcd36027f155f64dd8654bda5576ce4c37667a7e47eccadd',
            '../hermes_cli/credential_lifecycle.py': '8a6d135dc89594f1b9933a18e85ae20957b7c084f0297ff52c3b0dee71f3bf4d',
            '../agent/secret_scope.py': '6dee58a02152de57f3b1147906fe8f80ec1612f5d8bda6b79fa6f439adcf4431',
            '../tools/tool_backend_helpers.py': '079fc18f446914d256bd0984ecdb3af3a69eea4707a681808cf49a97a9c00a1e',
            '../hermes_cli/main.py': '89b443a578c40e7f365e22c320af2acda549807b94b8738ce278aac2b8bfaee1',
            '../cli.py': 'f15639d9cfa2faa6702c34f1d66393974b8d97566a88d42203043cf294d1974a',
            '../hermes_cli/cli_single_query.py': 'ee524db7ce7c6ff1e5e79a8ff47c3c0e8c6b72e37a55364231b9d6e29c6f9903',
            '../hermes_cli/quiet_single_query.py': '2af3c6dfb2e8b49764ccdfb5865a6915cf78822d2edd1df47a0d5d74bf4d062a',
            '../agent/turn_author.py': '8ced324eb7c51040b52f79dcd2e66b9fddc5f1fb6c7c1333cffbda59f62440b3',
            '../tools/bot_relay.py': 'a2686e86dca16dde62f04f35330cfaab88f1665ad1d316d3e6aa5a953ab19b48',
            '../tools/environments/local.py': '0317f6b42f11e8bb268859fe2ea791fdb12f0c1cd81c6a7c4d7504068c6d98da',
            '../gateway/session_context.py': '4b25540a8dd94898dcabaf2914adf7f9256624fb782f8987814702667fc262de',
            '../hermes_cli/middleware.py': '1fe2e27888aab268f5938b3efc33cb70cd137443c6dea1587c37bdb370b66a2d',
            '../agent/tool_executor.py': '70d085fb1c2e164a4713fc68088c02811f5a5cd36c65ac32c1ec963508433fdd',
            '../agent/inline_tool_executors.py': 'e4549d5f6720611feeaee33cfa20529923de5e114e904ae0d6f8867cab2c0933',
            '../agent/agent_runtime_helpers.py': '9954b8c89a880842e97eaeacf53bd5683b0d2f321f3ac2846494f35160ba6605',
            '../agent/memory_manager.py': 'ee189171986723631f0d49b0065cf0e32b6d97c7eab74f9532ad908c30309919',
            '../agent/memory_provider.py': '46f7073c312fcfdbc9538bdc280b7b180410755a7b0de896d7c2f83410850f05',
            '../hermes_cli/cli_agent_setup_mixin.py': '9ee7a457fb3af1d855396efb6c24bf2369f940f3b81aeb8f66be5dafd142b920',
            '../hermes_cli/cli_init_mixin.py': '8d3e69fc70b705cd51a14ca2c785355beb2081a42edcfe4bed7320ac32ff0ff4',
            '../hermes_state_schema.py': None,
            '../hermes_state_common.py': '16451a3228ffca1b769a86e5e9680c62aa9c6fd65af1d3d99f86942c15ed8e41',
            '../persistence_assembly.py': 'c8e2502953355e25f0aa8b51da02d609c60f436e8aefd204f2b343849fc7d1c1',
            '../persistence/conversation/sessions.py': '1ca4e59ee1bf3bfa753f761697d6f04575d3ff16ad4d3fda13566506e730aff8',
            '../persistence/conversation/messages.py': '0f8df6c95602b1d21b36790af737cc2fe28bb4b7b6b1a1e2cc72be50d24638c8',
            '../persistence/conversation/search.py': '26499e1861080d41d917214806c0c5de1fcb808ccf662e9c5e8b79ddb0ef6bf0',
            '../persistence/conversation/lineage.py': '7dae94eff85291622016525064fd3db15eee44bab8b5fb116e83f1df78a5ee6e',
            '../gateway/session_group_controls.py': 'b8cd03afa759e9dfffda4531c01a4c59d2129e27e2191cc3ea215b17a0088ee0',
            '../gateway/hosted_rooms_gateway_import.py': '899a682578f6ec4865283a9fe695a3fb8f5f2da754c3536b2a396f7a3c72458f',
            'methods_groups_forward.py': '7231e0c12131fa7f37a1809cade700de4f08da657d7b2c8eefdac67846528265',
            'ws.py': '9e2583f00e9255b7336269cbf078f0756ed79f9ddb9af0b6f55b58e656471f6e',
            'rpc_dispatch.py': 'aca66ba15d11fb8367d5d2bfc8dc640cd165deb176ab610c79fc3401109a0249',
            '../hermes_cli/web_server_app.py': '4499c023f2441c44400a5863e6b452e3382cd6cb0137f1ee75cd80efdc55218d',
            '../hermes_cli/web_server_session_token.py': '860fc60d3c2ed276ee259e7931261b190e6ac21ef8720986d6eb9b0e7c082b3a',
            '../hermes_cli/gateway_runtime.py': 'db535ae1fa66516c447e389436f783759d101816f631516728b58f930456c33c'}}]

def inspect_native_adapter():
    try:
        distribution_version = version("hermes-agent")
    except PackageNotFoundError:
        distribution_version = None
    report = {"supported": False, "distribution_version": distribution_version,
              "revision": None, "version": None, "server_requests": False, "fingerprints": {}}
    spec = find_spec("tui_gateway")
    if not spec or not spec.submodule_search_locations:
        report["reason"] = "Native tui_gateway module is unavailable"
        return report
    root = Path(next(iter(spec.submodule_search_locations)))
    # A later build may fingerprint surfaces an older one lacks; each build is matched
    # against its own complete file set, so files from different bundles never mix.
    for build in SUPPORTED_BUILDS:
        for name in build["files"]:
            if name not in report["fingerprints"]:
                path = root / name
                report["fingerprints"][name] = sha256(path.read_bytes()).hexdigest() if path.is_file() else None
    for build in SUPPORTED_BUILDS:
        if {name: report["fingerprints"][name] for name in build["files"]} == build["files"]:
            report.update(supported=True, version=build["version"], revision=build["revision"],
                          server_requests=build["server_requests"],
                          native_host=build.get("native_host", "stdio"),
                          fingerprints={name: report["fingerprints"][name] for name in build["files"]})
            return report
    report["reason"] = "Native adapter files do not match a tested source bundle"
    return report


class UnsupportedBuild(RuntimeError):
    """An expected refusal: the installed Hermes is not a tested native adapter surface."""


def check_native_adapter():
    report = inspect_native_adapter()
    if not report["supported"]:
        raise UnsupportedBuild("Unsupported native adapter surface. Run hermes bot-web doctor for a read-only compatibility report; do not downgrade or patch Hermes.")
    return report


def hermes_version(report):
    """``(version, source)`` for the Hermes that runs here. Package metadata reads ``0.0.0`` on
    images built from source, so it is the last resort: an install stamp (packaged builds) wins,
    then the fingerprinted build bot-web matched."""
    try:
        from hermes_cli.version_info import get_version_info
        info = get_version_info()
        if info.source not in {'git', 'local', 'unknown', 'fallback'} and info.base_version:
            return info.base_version, 'install-stamp'
    except Exception:
        pass
    if report.get('supported') and report.get('version'):
        return report['version'], 'fingerprinted-build'
    return report.get('distribution_version'), 'package-metadata'


def gateway_report():
    """Read-only: each enrolled pebble's profile and whether a gateway serves it now. Builds whose
    native host is stdio run turns in bot-web's own process and need no gateway."""
    import json
    import sqlite3
    from pathlib import Path
    from .workspace import workspace_path
    path = Path(workspace_path())
    if not path.is_file():
        return {'checked': False, 'reason': 'No workspace yet'}
    with sqlite3.connect(path.resolve().as_uri() + '?mode=ro', uri=True, timeout=2) as db:
        row = db.execute('SELECT data FROM workspace WHERE id=1').fetchone()
    bots = (json.loads(row[0]).get('bots') or {}) if row else {}
    profiles = sorted({bot.get('profile') or name for name, bot in bots.items()
                       if isinstance(bot, dict) and bot.get('enrolled') and not bot.get('deleted')})
    from hermes_cli.gateway_runtime import discover_gateway_endpoint
    from hermes_cli.profiles import get_profile_dir
    states = {}
    for name in profiles:
        try:
            states[name] = discover_gateway_endpoint(Path(get_profile_dir(name)), timeout=5).state
        except Exception as error:
            states[name] = 'unknown: ' + type(error).__name__
    down = [name for name, state in states.items() if state != 'ready']
    return {'checked': True, 'profiles': states, 'not_running': down}
