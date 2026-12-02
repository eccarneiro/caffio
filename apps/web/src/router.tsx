import { webRoutes } from '@caffio/shared';
import type { RouteObject } from 'react-router';
import { GuestOnly, RequireSession } from './auth/guards';
import { AppLayout } from './layouts/AppLayout';
import { AccountPage } from './pages/AccountPage';
import { AccountTastePage } from './pages/AccountTastePage';
import { AccountTasteQuizPage } from './pages/AccountTasteQuizPage';
import { AdminPage } from './pages/AdminPage';
import { ForgotPasswordPage } from './pages/ForgotPasswordPage';
import { HomeRedirect } from './pages/HomeRedirect';
import { LoginPage } from './pages/LoginPage';
import { NotFoundPage } from './pages/NotFoundPage';
import { ResetPasswordPage } from './pages/ResetPasswordPage';
import { SecurityPage } from './pages/SecurityPage';
import { SignupPage } from './pages/SignupPage';
import { TasteQuizPage } from './pages/TasteQuizPage';
import { TasteResultPage } from './pages/TasteResultPage';
import { TokenSignInPage } from './pages/TokenSignInPage';
import { TwoFactorPage } from './pages/TwoFactorPage';
import { TwoFactorSetupPage } from './pages/TwoFactorSetupPage';

/**
 * Mapa de rotas. Tudo que fica sob `RequireSession` exige login e 2FA concluído;
 * o admin exige ainda o papel de equipe. A API confere de novo em cada chamada.
 */
export const routes: RouteObject[] = [
  { path: '/', element: <HomeRedirect /> },
  {
    element: <GuestOnly />,
    children: [
      { path: webRoutes.login, element: <LoginPage /> },
      { path: webRoutes.signup, element: <SignupPage /> },
      { path: webRoutes.forgotPassword, element: <ForgotPasswordPage /> },
    ],
  },
  // Questionário de paladar: público, com ou sem sessão.
  { path: webRoutes.tasteQuiz, element: <TasteQuizPage /> },
  { path: webRoutes.tasteResult, element: <TasteResultPage /> },
  // Links de e-mail funcionam com ou sem sessão aberta.
  { path: webRoutes.verifyEmail, element: <TokenSignInPage kind="verifyEmail" /> },
  { path: webRoutes.magicLink, element: <TokenSignInPage kind="magicLink" /> },
  { path: webRoutes.resetPassword, element: <ResetPasswordPage /> },
  // As telas de 2FA cuidam da própria sessão: ela existe, mas ainda está incompleta.
  { path: webRoutes.twoFactor, element: <TwoFactorPage /> },
  { path: webRoutes.twoFactorSetup, element: <TwoFactorSetupPage /> },
  {
    element: <RequireSession />,
    children: [
      {
        element: <AppLayout />,
        children: [
          { path: webRoutes.account, element: <AccountPage /> },
          { path: webRoutes.accountTaste, element: <AccountTastePage /> },
          { path: webRoutes.accountTasteQuiz, element: <AccountTasteQuizPage /> },
          { path: webRoutes.accountSecurity, element: <SecurityPage /> },
        ],
      },
    ],
  },
  {
    element: <RequireSession roles={['OPERADOR', 'ADMIN']} />,
    children: [
      {
        element: <AppLayout />,
        children: [{ path: webRoutes.admin, element: <AdminPage /> }],
      },
    ],
  },
  { path: '*', element: <NotFoundPage /> },
];
