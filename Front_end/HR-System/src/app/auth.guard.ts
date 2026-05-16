

// import { inject, Injectable } from "@angular/core";
// import { CanActivate } from "@angular/router";
// import { Router } from "@angular/router";
// import { AuthService } from "./services/auth.service";

// @Injectable({
//     providedIn: 'root'
// })
// export class AuthGuard implements CanActivate{
//     router=inject(Router);
//     auth=inject(AuthService);
//     canActivate(): boolean {
//         if(this.auth.isLoggedIn()){
//             return true;
//         }
//         this.router.navigate(['/login']);
//         return false;
//     }

// }
