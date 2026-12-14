import { Inject, InjectionToken, ModuleWithProviders, NgModule, Provider, inject } from "@angular/core";
import { ActivatedRoute, Router } from "@angular/router";
import { Code, ConnectError, Interceptor, PromiseClient, Transport, createPromiseClient } from "@connectrpc/connect";
import { createConnectTransport } from "@connectrpc/connect-web";

import { AuthService, IntrospectResponse, LoginResponse, NotifyService, RefreshTokenResponse, RoleService, SelfServiceService, UserService } from '@tierklinik-dobersberg/apis/idm/v1'
import { CalendarService, HolidayService } from '@tierklinik-dobersberg/apis/calendar/v1';
import { ConstraintService, OffTimeService, RosterChangedEvent, RosterService, WorkShiftService, WorkTimeService } from '@tierklinik-dobersberg/apis/roster/v1';
import { CallService, OnCallChangeEvent, OverwriteCreatedEvent, VoiceMailService } from '@tierklinik-dobersberg/apis/pbx3cx/v1';
import { CustomerService, PatientService } from '@tierklinik-dobersberg/apis/customer/v1';
import { CommentService } from '@tierklinik-dobersberg/apis/comment/v1';
import { TaskService, BoardService } from '@tierklinik-dobersberg/apis/tasks/v1';
import { EventService } from '@tierklinik-dobersberg/apis/events/v1';
import { OfficeHourService } from '@tierklinik-dobersberg/apis/office_hours/v1';
import { OrthancBridge } from '@tierklinik-dobersberg/apis/orthanc_bridge/v1';
import { LongRunningService } from '@tierklinik-dobersberg/apis/longrunning/v1';
import { TreatmentService, SpeciesService } from '@tierklinik-dobersberg/apis/treatment/v1'
import { createRegistry, IExtensionRegistry, IMessageTypeRegistry } from "@bufbuild/protobuf";
import { AccessTokenRefresher } from "./access_token_refresher";

// AnyFn is not exporeted by @connectrpc/connect
type AnyFn = Interceptor extends ((next: infer T) => infer T) ? T : never;

export interface ConnectConfig {
  accountService: string;
  calendarService: string;
  rosterService: string;
  commentService: string;
  callService: string;
  customerService: string;
  eventService: string;
  taskService: string;
  officeHourService: string;
  orthancBridge: string;
  longRunning: string;
  treatmentService: string;

  registry?: IMessageTypeRegistry & Partial<IExtensionRegistry>;
}

export type UnauthtenticatedHandlerFunc = (err: ConnectError) => void;

export const CONNECT_CONFIG = new InjectionToken<ConnectConfig>('CONNECT_CONFIG');
export const UNAUTHENCIATED_HANDLER = new InjectionToken<UnauthtenticatedHandlerFunc[]>('UNAUTHENTICATED_HANDLER');

export const AUTH_SERVICE = new InjectionToken<AuthServiceClient>('AUTH_SERVICE');
export const SELF_SERVICE = new InjectionToken<SelfServiceClient>('SELF_SERVICE');
export const USER_SERVICE = new InjectionToken<UserServiceClient>('USER_SERVICE');
export const ROLE_SERVICE = new InjectionToken<RoleServiceClient>('ROLE_SERVICE');
export const CALENDAR_SERVICE = new InjectionToken<CalendarServiceClient>('CALENDAR_SERVICE');
export const HOLIDAY_SERVICE = new InjectionToken<HolidayServiceClient>('HOLIDAY_SERVICE');
export const ROSTER_SERVICE = new InjectionToken<RosterServiceClient>('ROSTER_SERVICE');
export const WORK_SHIFT_SERVICE = new InjectionToken<WorkShiftServiceClient>('WORK_SHIFT_SERVICE');
export const CALL_SERVICE = new InjectionToken<CallServiceClient>('OVERWRITE_SERVICE');
export const OFFTIME_SERVICE = new InjectionToken<OffTimeServiceClient>('OFFTIME_SERVICE');
export const WORKTIME_SERVICE = new InjectionToken<WorkTimeServiceClient>('WORKTIME_SERVICE');
export const COMMENT_SERVICE = new InjectionToken<CommentServiceClient>('COMMENT_SERVICE');
export const CONSTRAINT_SERVICE = new InjectionToken<ConstraintServiceClient>('CONSTRAINT_SERVICE');
export const NOTIFY_SERIVCE = new InjectionToken<NotifyServiceClient>('NOTIFY_SERVICE');
export const CUSTOMER_SERVICE = new InjectionToken<CustomerServiceClient>('CUSTOMER_SERVICE');
export const VOICE_MAIL_SERIVCE = new InjectionToken<VoiceMailServiceClient>('VOICE_MAIL_SERVICE')
export const EVENT_SERVICE = new InjectionToken<EventServiceClient>('EVENT_SERVICE')
export const TASK_SERVICE = new InjectionToken<TaskServiceClient>('TASK_SERVICE');
export const BOARD_SERVICE = new InjectionToken<BoardServiceClient>('TASK_SERVICE');
export const OFFICE_HOUR_SERIVCE = new InjectionToken<OfficeHourServiceClient>('OFFICE_HOUR_SERVICE');
export const ORTHANC_BRIDGE_SERVICE = new InjectionToken<OrthancBridgeClient>('ORTHANC_BRIDGE_CLIENT')
export const LONGRUNNING_SERVICE = new InjectionToken<LongRunningServiceClient>('LONGRUNNING')
export const PATIENT_SERVICE = new InjectionToken<PatientServiceClient>('PATIENT_SERVICE')
export const TREATMENT_SERIVCE = new InjectionToken<TreatmentServiceClient>('TREATMENT_SERVICE')
export const SPECIES_SERIVCE = new InjectionToken<SpeciesServiceClient>('SPECIES_SERVICE')

export type AuthServiceClient = PromiseClient<typeof AuthService>;
export type SelfServiceClient = PromiseClient<typeof SelfServiceService>;
export type UserServiceClient = PromiseClient<typeof UserService>;
export type RoleServiceClient = PromiseClient<typeof RoleService>;
export type CalendarServiceClient = PromiseClient<typeof CalendarService>;
export type RosterServiceClient = PromiseClient<typeof RosterService>;
export type CallServiceClient = PromiseClient<typeof CallService>;
export type WorkShiftServiceClient = PromiseClient<typeof WorkShiftService>;
export type HolidayServiceClient = PromiseClient<typeof HolidayService>;
export type OffTimeServiceClient = PromiseClient<typeof OffTimeService>;
export type WorkTimeServiceClient = PromiseClient<typeof WorkTimeService>;
export type CommentServiceClient = PromiseClient<typeof CommentService>;
export type ConstraintServiceClient = PromiseClient<typeof ConstraintService>;
export type NotifyServiceClient = PromiseClient<typeof NotifyService>;
export type CustomerServiceClient = PromiseClient<typeof CustomerService>;
export type VoiceMailServiceClient = PromiseClient<typeof VoiceMailService>;
export type EventServiceClient = PromiseClient<typeof EventService>;
export type TaskServiceClient = PromiseClient<typeof TaskService>;
export type BoardServiceClient = PromiseClient<typeof BoardService>;
export type OfficeHourServiceClient = PromiseClient<typeof OfficeHourService>;
export type OrthancBridgeClient = PromiseClient<typeof OrthancBridge>;
export type LongRunningServiceClient = PromiseClient<typeof LongRunningService>;
export type PatientServiceClient = PromiseClient<typeof PatientService>;
export type TreatmentServiceClient = PromiseClient<typeof TreatmentService>;
export type SpeciesServiceClient = PromiseClient<typeof SpeciesService>;

function serviceClientFactory(type: any, ep: Exclude<keyof ConnectConfig, 'registry'>) {
  return ((route: ActivatedRoute, router: Router, cfg: ConnectConfig, handler: UnauthtenticatedHandlerFunc[]) => {
    let transport = transportFactory(route, router, cfg, ep, handler);
    return createPromiseClient(type, transport);
  });
}

function makeProvider(token: InjectionToken<any>, type: any, ep: Exclude<keyof ConnectConfig, 'registry'>): Provider {
  return {
    deps: [
      ActivatedRoute,
      Router,
      CONNECT_CONFIG,
      UNAUTHENCIATED_HANDLER,
    ],
    provide: token,
    useFactory: serviceClientFactory(type, ep),
  }
}

export const connectProviders: Provider[] = [
  makeProvider(AUTH_SERVICE, AuthService, "accountService") ,
  makeProvider(SELF_SERVICE, SelfServiceService, "accountService"),
  makeProvider(USER_SERVICE, UserService, "accountService"),
  makeProvider(ROLE_SERVICE, RoleService, "accountService"),
  makeProvider(NOTIFY_SERIVCE, NotifyService, "accountService"),
  makeProvider(CALENDAR_SERVICE, CalendarService, "calendarService"),
  makeProvider(HOLIDAY_SERVICE, HolidayService, "calendarService"),
  makeProvider(ROSTER_SERVICE, RosterService, "rosterService"),
  makeProvider(WORK_SHIFT_SERVICE, WorkShiftService, "rosterService"),
  makeProvider(CALL_SERVICE, CallService, "callService"),
  makeProvider(VOICE_MAIL_SERIVCE, VoiceMailService, "callService"),
  makeProvider(OFFTIME_SERVICE, OffTimeService, "rosterService"),
  makeProvider(WORKTIME_SERVICE, WorkTimeService, "rosterService"),
  makeProvider(CONSTRAINT_SERVICE, ConstraintService, "rosterService"),
  makeProvider(COMMENT_SERVICE, CommentService, "commentService"),
  makeProvider(CUSTOMER_SERVICE, CustomerService, "customerService"),
  makeProvider(EVENT_SERVICE, EventService, "eventService"),
  makeProvider(TASK_SERVICE, TaskService, "taskService"),
  makeProvider(BOARD_SERVICE, BoardService, "taskService"),
  makeProvider(OFFICE_HOUR_SERIVCE, OfficeHourService, "officeHourService"),
  makeProvider(ORTHANC_BRIDGE_SERVICE, OrthancBridge, "orthancBridge"),
  makeProvider(LONGRUNNING_SERVICE, LongRunningService, "longRunning"),
  makeProvider(PATIENT_SERVICE, PatientService, 'customerService'),
  makeProvider(TREATMENT_SERIVCE, TreatmentService, 'treatmentService'),
  makeProvider(SPECIES_SERIVCE, SpeciesService, "treatmentService")
]

export function injectLongRunning(): LongRunningServiceClient {
  return inject(LONGRUNNING_SERVICE)
}

export function injectAuthService(): AuthServiceClient {
  return inject(AUTH_SERVICE);
}

export function injectSelfService(): SelfServiceClient {
  return inject(SELF_SERVICE);
}

export function injectUserService(): UserServiceClient {
  return inject(USER_SERVICE);
}

export function injectRoleService(): RoleServiceClient {
  return inject(ROLE_SERVICE)
}

export function injectNotifyService(): NotifyServiceClient {
  return inject(NOTIFY_SERIVCE);
}

export function injectCalendarService(): CalendarServiceClient {
  return inject(CALENDAR_SERVICE)
}

export function injectHolidayService(): HolidayServiceClient {
  return inject(HOLIDAY_SERVICE)
}

export function injectRosterService(): RosterServiceClient {
  return inject(ROSTER_SERVICE)
}

export function injectWorkShiftService(): WorkShiftServiceClient {
  return inject(WORK_SHIFT_SERVICE)
}

export function injectCallService(): CallServiceClient {
  return inject(CALL_SERVICE)
}

export function injectOfftimeService(): OffTimeServiceClient {
  return inject(OFFTIME_SERVICE)
}

export function injectWorktimeSerivce(): WorkTimeServiceClient {
  return inject(WORKTIME_SERVICE);
}

export function injectCommentService(): CommentServiceClient {
  return inject(COMMENT_SERVICE);
}

export function injectCustomerService(): CustomerServiceClient {
  return inject(CUSTOMER_SERVICE);
}

export function injectVoiceMailService(): VoiceMailServiceClient {
  return inject(VOICE_MAIL_SERIVCE);
}

export function injectEventService(): EventServiceClient {
  return inject(EVENT_SERVICE);
}

export function injectBoardService(): BoardServiceClient {
  return inject(BOARD_SERVICE)
}

export function injectTaskService(): TaskServiceClient {
  return inject(TASK_SERVICE);
}

export function injectOrthancClient(): OrthancBridgeClient {
  return inject(ORTHANC_BRIDGE_SERVICE)
}

export function injectOfficeHourService(): OfficeHourServiceClient {
  return inject(OFFICE_HOUR_SERIVCE);
}

export function injectPatientService(): PatientServiceClient {
  return inject(PATIENT_SERVICE)
}

export function injectTreatmentService(): TreatmentServiceClient {
  return inject(TREATMENT_SERIVCE);
}

export function injectSpeciesService(): SpeciesServiceClient {
  return inject(SPECIES_SERIVCE)
}

/** Methods of the AuthService that must not trigger a token refresh. */
const authMethodsWithoutRefresh = ['Login', 'RefreshToken', 'Logout'];

let sharedRefresher: AccessTokenRefresher | null = null;

/**
 * Returns the AccessTokenRefresher shared by all transports, creating it on
 * first use. The access and refresh tokens are stored in cookies shared by
 * all services, so there must only be a single refresher.
 */
export function getAccessTokenRefresher(route: ActivatedRoute, router: Router, cfg: ConnectConfig, handler: UnauthtenticatedHandlerFunc[]): AccessTokenRefresher {
  if (sharedRefresher !== null) {
    return sharedRefresher;
  }

  // the AuthService client must not use the refresh interceptor itself.
  const authClient = createPromiseClient(AuthService, createConnectTransport({
    baseUrl: cfg.accountService,
    credentials: 'include',
  }));

  sharedRefresher = new AccessTokenRefresher({
    refresh: async () => {
      let redirect = route.snapshot.queryParamMap.get("redirect");
      if (!redirect && router.getCurrentNavigation() !== null) {
        redirect = router.getCurrentNavigation()!.extractedUrl.queryParamMap.get("redirect")
      }

      const res = await authClient.refreshToken({
        requestedRedirect: redirect || '',
      })

      const expiresAt = res.accessToken?.expiresAt?.toDate();
      if (expiresAt) {
        return expiresAt;
      }

      // Older versions of cisidm do not report the expiry in the
      // RefreshToken response, ask for it so the next refresh can happen
      // before the new token expires.
      try {
        const info = await authClient.introspect({ readMask: { paths: ['valid_time'] } });
        return info.validTime?.toDate();
      } catch (err) {
        console.warn('failed to get the expiry of the new access token', err);
        return undefined;
      }
    },
    onRefreshFailed: err => {
      console.error("failed to refresh token", err)

      handler?.forEach(handler => {
        handler(ConnectError.from(err));
      })
    },
  });

  return sharedRefresher;
}

/**
 * Returns the AccessTokenRefresher shared by all transports, e.g. to refresh
 * the access token for requests that are not sent using connect.
 */
export function injectAccessTokenRefresher(): AccessTokenRefresher {
  return getAccessTokenRefresher(inject(ActivatedRoute), inject(Router), inject(CONNECT_CONFIG), inject(UNAUTHENCIATED_HANDLER));
}

/**
 * An interceptor that keeps the access token fresh:
 *
 *  - Requests rejected as unauthenticated are retried after refreshing the
 *    access token.
 *  - The expiry of the access token is taken from Login, RefreshToken and
 *    Introspect responses so it can be refreshed proactively before it
 *    expires. This is required since services behind the forward-auth proxy
 *    might not report an expired token as unauthenticated (or the response
 *    cannot be read due to CORS).
 */
export function accessTokenInterceptor(refresher: AccessTokenRefresher): Interceptor {
  return (next: AnyFn) => async (req) => {
    const isAuthService = req.service.typeName === AuthService.typeName;

    if (isAuthService && authMethodsWithoutRefresh.includes(req.method.name)) {
      const res = await next(req);

      if (!res.stream) {
        switch (req.method.name) {
          // only update the expiry if it's reported (older versions of
          // cisidm don't), otherwise keep the current schedule.
          case 'Login': {
            const msg = res.message as LoginResponse;
            if (msg.response.case === 'accessToken' && msg.response.value.expiresAt) {
              refresher.setExpiry(msg.response.value.expiresAt.toDate());
            }
            break;
          }
          case 'RefreshToken': {
            const expiresAt = (res.message as RefreshTokenResponse).accessToken?.expiresAt;
            if (expiresAt) {
              refresher.setExpiry(expiresAt.toDate());
            }
            break;
          }
          case 'Logout':
            refresher.setExpiry(undefined);
            break;
        }
      }

      return res;
    }

    // don't send requests with a token that is about to be replaced.
    await refresher.waitForPendingRefresh();

    const generation = refresher.generation;

    try {
      const res = await next(req);

      if (isAuthService && req.method.name === 'Introspect' && !res.stream) {
        const validTime = (res.message as IntrospectResponse).validTime;
        if (validTime) {
          refresher.setExpiry(validTime.toDate());
        }
      }

      return res;
    } catch (err) {
      if (ConnectError.from(err).code !== Code.Unauthenticated) {
        throw err;
      }

      console.log(`[DEBUG] call to ${req.service.typeName}/${req.method.name} not authenticated, trying to refresh token`)

      try {
        await refresher.refreshForRequest(generation);
      } catch (_) {
        // onRefreshFailed has been called already
        throw err;
      }

      // retry with the new access token.
      return await next(req);
    }
  }
}

const defaultRegistry = createRegistry(
    RosterChangedEvent,
    OnCallChangeEvent,
    OverwriteCreatedEvent,
)

export function transportFactory(route: ActivatedRoute, router: Router, cfg: ConnectConfig, endpoint: Exclude<keyof ConnectConfig, 'registry'>, handler: UnauthtenticatedHandlerFunc[]): Transport {
  const refresher = getAccessTokenRefresher(route, router, cfg, handler);

  return createConnectTransport({
    baseUrl: cfg[endpoint],
    credentials: 'include',
    jsonOptions: {
      ignoreUnknownFields: true,
      typeRegistry: cfg.registry || defaultRegistry,
    },
    interceptors: [
      accessTokenInterceptor(refresher),
    ],
  })
}

@NgModule({
  providers: connectProviders,
})
export class TkdConnectModule {
  static forRoot(cfg: ConnectConfig, handler?: UnauthtenticatedHandlerFunc[]): ModuleWithProviders<TkdConnectModule> {
    return {
      ngModule: TkdConnectModule,
      providers: [
        {
          provide: CONNECT_CONFIG,
          useValue: cfg,
        },
        {
          provide: UNAUTHENCIATED_HANDLER,
          useValue: handler || []
        },
      ]
    }
  }
}
