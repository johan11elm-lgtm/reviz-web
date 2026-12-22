import UIKit
import Capacitor

// Écran gardé allumé pendant l'analyse d'une leçon (src/services/ecranAllume.js) : le verrouillage
// automatique endort l'app, et iOS coupe alors la requête en plein scan.
@objc(EcranAllumePlugin)
class EcranAllumePlugin: CAPPlugin, CAPBridgedPlugin {
    let identifier = "EcranAllumePlugin"
    let jsName = "EcranAllume"
    let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "regler", returnType: CAPPluginReturnPromise)
    ]

    @objc func regler(_ call: CAPPluginCall) {
        let allume = call.getBool("allume") ?? false
        DispatchQueue.main.async {
            UIApplication.shared.isIdleTimerDisabled = allume
            call.resolve(["allume": UIApplication.shared.isIdleTimerDisabled])
        }
    }
}

class RevizViewController: CAPBridgeViewController {
    override func capacitorDidLoad() {
        bridge?.registerPluginInstance(EcranAllumePlugin())
    }
}

class SceneDelegate: UIResponder, UIWindowSceneDelegate {
    var window: UIWindow?

    func scene(_ scene: UIScene, willConnectTo session: UISceneSession, options connectionOptions: UIScene.ConnectionOptions) {
        guard let windowScene = scene as? UIWindowScene else { return }

        window = UIWindow(windowScene: windowScene)
        window?.rootViewController = RevizViewController()
        window?.makeKeyAndVisible()

        SceneDelegateProxy.shared.scene(scene, willConnectTo: session, options: connectionOptions)
    }

    func scene(_ scene: UIScene, openURLContexts URLContexts: Set<UIOpenURLContext>) {
        SceneDelegateProxy.shared.scene(scene, openURLContexts: URLContexts)
    }

    func scene(_ scene: UIScene, continue userActivity: NSUserActivity) {
        SceneDelegateProxy.shared.scene(scene, continue: userActivity)
    }
}
